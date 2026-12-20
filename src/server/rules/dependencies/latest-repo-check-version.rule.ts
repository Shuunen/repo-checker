import { escapeRegExp, invariant } from 'es-toolkit'
import packageJson from '../../../../package.json' with { type: 'json' }
import { defineRule } from '../../engine/define-rule.ts'
import { dependencyVersion, hasDependency } from '../../engine/package-json.ts'

const name = 'repo-check'

/**
 * Tell if a version is a stable release, a prerelease like 2.0.0-rc.1 cannot be installed with a range like ^2.0
 * @param version - the version to check
 * @returns true when the version has no prerelease part
 * @example isStable('2.0.0-rc.1') // false
 */
export const isStable = (version: string) => !version.includes('-')

/**
 * Find the version of repo-check to ask for: the highest one published on npm, else the version of repo-check itself
 * @param flags - the project flags
 * @param flags.repoCheckVersion - the highest published version, given by the scan
 * @param ownVersion - the version of repo-check itself
 * @returns the version
 */
export function wantedRepoCheckVersion({ repoCheckVersion }: Readonly<{ repoCheckVersion?: string }>, ownVersion: string) {
  return repoCheckVersion ?? ownVersion
}

/**
 * Find the version to write for repo-check: `2.1` for a stable release, the exact version for a prerelease because a range like ^2.0 never matches it
 * @param version - the version of repo-check to ask for
 * @returns the version without the range prefix
 * @example latestRange('2.1.3') // '2.1'
 * @example latestRange('2.0.0-rc.1') // '2.0.0-rc.1'
 */
export function latestRange(version: string) {
  const [major, minor] = version.split('.')
  return isStable(version) ? `${major}.${minor}` : version
}

const workspaceFile = 'pnpm-workspace.yaml'
const catalogPrefix = 'catalog:'

/** Where a dependency is declared in a pnpm catalog */
interface CatalogEntry {
  /** The index of its line in the workspace file */
  line: number
  /** Its version range, without quotes */
  range: string
}

/**
 * Find a dependency in a catalog of the pnpm workspace file, the default `catalog:` or a named one under `catalogs:`
 * @param text - the workspace file text
 * @param catalog - the catalog name, empty for the default one
 * @param dependency - the dependency name
 * @returns the entry, undefined when the catalog does not list it
 * @example findCatalogEntry('catalog:\n  repo-check: ^2.0.0\n', '', 'repo-check') // { line: 1, range: '^2.0.0' }
 */
export function findCatalogEntry(text: string, catalog: string, dependency: string): CatalogEntry | undefined {
  const lines = text.split('\n')
  const header = catalog === '' ? /^catalog:\s*$/u : new RegExp(`^  ['"]?${escapeRegExp(catalog)}['"]?:\\s*$`, 'u')
  const start = lines.findIndex((line, index) => header.test(line) && (catalog === '' || lines.slice(0, index).some(before => /^catalogs:\s*$/u.test(before))))
  const entry = new RegExp(`^\\s+['"]?${escapeRegExp(dependency)}['"]?:\\s*['"]?(?<range>[^'"\\s#]+)`, 'u')
  for (const [offset, line] of lines.slice(start + 1).entries()) {
    if (start === -1 || (/^\S/u.test(line) && !line.startsWith('#')) || (catalog !== '' && /^ {0,2}\S/u.test(line) && !line.startsWith('#'))) return undefined
    const range = entry.exec(line)?.groups?.range
    if (range !== undefined) return { line: start + 1 + offset, range }
  }
  return undefined
}

/**
 * Write a new range on the line of a catalog entry
 * @param text - the workspace file text
 * @param entry - the catalog entry
 * @param range - the range to write
 * @returns the text with the line changed
 * @example replaceLine('catalog:\n  a: ^1.0.0\n', { line: 1, range: '^1.0.0' }, '^2.0') // 'catalog:\n  a: ^2.0\n'
 */
function replaceLine(text: string, entry: Readonly<CatalogEntry>, range: string) {
  return text
    .split('\n')
    .map((line, index) => (index === entry.line ? line.replace(entry.range, range) : line))
    .join('\n')
}

/**
 * Make the rule that wants the projects to depend on the latest major.minor of repo-check, or on the exact prerelease while the latest published version is one, like ^2.0.0-rc.1
 * @param repoCheckVersion - the version of repo-check itself, used when the scan could not read npm
 * @returns the rule
 * @example const rule = createLatestRepoCheckVersion('1.46.0')
 */
export function createLatestRepoCheckVersion(repoCheckVersion: string) {
  return defineRule({
    appliesTo: ({ flags, pkg }) => flags.repoId !== 'repo-checker' && hasDependency(pkg, name),
    async check({ files, flags, pkg, report }) {
      const version = dependencyVersion(pkg, name)
      invariant(version !== undefined, 'appliesTo guarantees the dependency')
      const latest = latestRange(wantedRepoCheckVersion(flags, repoCheckVersion))
      const isLatest = (range: string) => new RegExp(`^[\\^~]?${latest.replaceAll('.', String.raw`\.`)}\\b`, 'u').test(range)
      if (version.startsWith(catalogPrefix)) {
        const text = await files.readText(workspaceFile)
        const entry = text === undefined ? undefined : findCatalogEntry(text, version.slice(catalogPrefix.length), name)
        if (entry !== undefined && !isLatest(entry.range)) report({ data: { file: workspaceFile, latest }, fix: fixer => fixer.text(workspaceFile, current => replaceLine(current, entry, `^${latest}`)), messageId: 'outdatedCatalog' })
        return
      }
      const section = pkg?.dependencies?.[name] === undefined ? 'devDependencies' : 'dependencies'
      if (!isLatest(version)) report({ data: { latest }, fix: fixer => fixer.json('package.json').set([section, name], `^${latest}`), messageId: 'outdated' })
    },
    meta: { fixable: true, id: 'latest-repo-check-version', messages: { outdated: 'repo-check is not at the latest version, like "repo-check": "^{{latest}}"', outdatedCatalog: 'repo-check is not at the latest version in the catalog of {{file}}, like repo-check: ^{{latest}}' }, severity: 'warning' },
  })
}

export const latestRepoCheckVersion = createLatestRepoCheckVersion(packageJson.version)
