import { invariant } from 'es-toolkit'
import { defineRule } from '../../engine/define-rule.ts'
import { requireFile } from '../../engine/file-rules.ts'
import type { FileReader } from '../../engine/io.ts'

/** The names of the changelog, the first one that exists is read */
const changelogFiles = ['CHANGELOG.md', 'changelog.md'] as const

/** A version heading of a changelog, like `## [1.2.0] - 2026-01-01` or `## 1.2.0`, `## [Unreleased]` does not match */
const versionHeading = /^##\s+\[?v?(?<version>\d+\.\d+\.\d+[^\]\s]*)\]?/mu

/** A section heading of a changelog, like `## [1.2.0] - 2026-01-01` or `## [Unreleased]`, with what follows the `## ` */
const sectionHeading = /^##\s+(?<title>.+)$/u

/** The ` in <version>` end of a group heading, like `### Added in 1.2.0` */
const groupSuffix = /\s+in\s+(?:v?\d+\.\d+\.\d+\S*|Unreleased)\s*$/iu

/**
 * Read the first changelog that exists
 * @param files - the reader of the project files
 * @returns the text, undefined when the project has no changelog
 */
async function readChangelog(files: Readonly<FileReader>) {
  const [upper, lower] = await Promise.all(changelogFiles.map(file => files.readText(file)))
  return upper ?? lower
}

/**
 * Find the file name of the changelog
 * @param files - the reader of the project files
 * @returns the name of the first changelog that exists, undefined when there is none
 */
async function findChangelogName(files: Readonly<FileReader>) {
  const [upper] = await Promise.all(changelogFiles.map(file => files.readText(file)))
  return upper === undefined ? changelogFiles[1] : changelogFiles[0]
}

/** A group heading that does not end the way its section wants */
interface BadGroup {
  /** The index of the line in the changelog */
  line: number
  /** The heading as it should be */
  expected: string
  /** The heading as it is */
  found: string
}

/**
 * Get what a group heading must end with in a section: ` in <version>` for a released version, nothing for `[Unreleased]`
 * @param heading - the `## ` line of the section
 * @returns the ending, undefined for a section that is neither
 */
function sectionEnding(heading: string) {
  const version = versionHeading.exec(heading)?.groups?.version
  if (version !== undefined) return ` in ${version}`
  return /unreleased/iu.test(heading) ? '' : undefined
}

/**
 * Find the group headings that do not end the way their section wants: `### Added in 1.2.0` in a released version, a bare `### Added` in `[Unreleased]`
 * @param text - the changelog
 * @returns the bad headings
 */
function findBadGroups(text: string) {
  let ending: string | undefined = undefined
  const bad: BadGroup[] = []
  for (const [line, content] of text.split('\n').entries()) {
    if (sectionHeading.test(content)) ending = sectionEnding(content)
    const expected = `${content.replace(groupSuffix, '').trimEnd()}${ending}`
    if (ending !== undefined && content.startsWith('### ') && content.trimEnd() !== expected) bad.push({ expected, found: content.trimEnd(), line })
  }
  return bad
}

export const changelogExists = requireFile({ files: changelogFiles, id: 'changelog-exists', message: 'no {{file}} file, keep a list of the changes by version', severity: 'warning', when: ({ pkg }) => pkg !== undefined })

export const changelogLatestVersion = defineRule({
  async appliesTo({ files, pkg }) {
    const text = await readChangelog(files)
    return pkg?.version !== undefined && text !== undefined && versionHeading.test(text)
  },
  async check({ files, pkg, report }) {
    const text = await readChangelog(files)
    invariant(text !== undefined && pkg?.version !== undefined, 'appliesTo guarantees a changelog and a version')
    const top = versionHeading.exec(text)?.groups?.version
    if (top !== pkg.version) report({ data: { top: String(top), version: pkg.version }, messageId: 'wrong' })
  },
  meta: { id: 'changelog-latest-version', messages: { wrong: 'the top entry of the changelog is {{top}} but package.json version is {{version}}, add the entry of the version you release' }, severity: 'warning' },
})

export const changelogGroupsVersioned = defineRule({
  async appliesTo({ files }) {
    return (await readChangelog(files)) !== undefined
  },
  async check({ files, report }) {
    const text = await readChangelog(files)
    invariant(text !== undefined, 'appliesTo guarantees a changelog')
    const file = await findChangelogName(files)
    for (const { expected, found, line } of findBadGroups(text))
      report({
        data: { expected, found },
        fix: fixer =>
          fixer.text(file, current =>
            current
              .split('\n')
              .map((content, index) => (index === line ? expected : content))
              .join('\n'),
          ),
        messageId: 'wrong',
      })
  },
  meta: { fixable: true, id: 'changelog-groups-versioned', messages: { wrong: 'the changelog heading "{{found}}" must be "{{expected}}": ` in <version>` in a released version, nothing in [Unreleased]' }, severity: 'warning' },
})
