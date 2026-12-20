/**
 * The `lint:types` command of a project, one `tsc -p` per tsconfig.
 * @module
 */
import type { Context } from '../../engine/context.ts'

/**
 * List the tsconfig files `lint:types` must check: every `tsconfig.<name>.json` of the root, or `tsconfig.json` when there is no other
 * @param context - the project context
 * @param context.files - the project files reader
 * @returns the file names, sorted, empty when the project has no tsconfig
 */
async function tsconfigFiles({ files }: Readonly<Context>) {
  const all = await files.search(/\S/u)
  const variants = all.filter(file => /^tsconfig\.[\w-]+\.json$/u.test(file))
  if (variants.length > 0) return variants
  return all.includes('tsconfig.json') ? ['tsconfig.json'] : []
}

/** The extra flags of `tsc` for a tsconfig with `contentMappers`, like the Astro one, the first list is the one written, the others are accepted */
const contentMapperFlags = [' --noEmit --runExternalCode', ' --runExternalCode', ''] as const

/**
 * Get the `lint:types` commands: one `tsc -p` per tsconfig, the ones with `contentMappers` (Astro pages) may run external code to type them, without it their files are not checked
 * @param context - the project context
 * @returns the accepted commands, the first one is the one to write, empty when the project has no tsconfig
 * @example await typesCommands(context) // ['tsc -p tsconfig.app.json']
 */
export async function typesCommands(context: Readonly<Context>) {
  const { files } = context
  const names = await tsconfigFiles(context)
  if (names.length === 0) return []
  const mapped = await Promise.all(names.map(async name => /"contentMappers"/u.test(String(await files.readText(name)))))
  const build = (flags: string) => names.map((name, index) => `tsc -p ${name}${mapped[index] === true ? flags : ''}`).join(' && ')
  return mapped.includes(true) ? contentMapperFlags.map(flags => build(flags)) : [build('')]
}
