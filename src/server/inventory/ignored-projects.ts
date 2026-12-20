import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Result } from 'shuutils'

/** How many spaces indent the file on disk */
const indent = 2

/** The projects the user ignores, the dashboard lists them apart */
export interface IgnoredProjects {
  /** Tell if a project is ignored */
  isProjectIgnored: (project: string) => boolean
  /** Ignore a project, or stop ignoring it, resolves once it is saved on disk */
  setProjectIgnored: (project: string, isIgnored: boolean) => Promise<void>
}

/** Ignores no project and saves nothing, the default where no ignore is wanted */
export const neverIgnoredProjects: IgnoredProjects = { isProjectIgnored: () => false, setProjectIgnored: () => Promise.resolve() }

/**
 * Read the file, an unreadable or broken file is the same as no file: no project is ignored
 * @param file - the path of the file
 * @returns the names it holds
 */
async function readNames(file: string) {
  const read = await Result.trySafe(
    (async () => {
      const data: unknown = JSON.parse(await readFile(file, 'utf8'))
      return Array.isArray(data) ? data.filter((name): name is string => typeof name === 'string') : []
    })(),
  )
  return new Set(read.ok ? read.value : [])
}

/**
 * Open the ignored projects saved on disk. Every change is written at once, to a temporary file that replaces the real one, so a crash never leaves a half written file
 * @param file - the path of the file, see `ignoredProjectsFile`
 * @returns the ignored projects
 * @example const ignored = await createIgnoredProjects(ignoredProjectsFile())
 */
export async function createIgnoredProjects(file: string): Promise<IgnoredProjects> {
  const names = await readNames(file)
  let saving = Promise.resolve()
  return {
    isProjectIgnored: project => names.has(project),
    setProjectIgnored(project, isIgnored) {
      if (isIgnored) names.add(project)
      else names.delete(project)
      const content = `${JSON.stringify([...names].toSorted(), undefined, indent)}\n`
      saving = (async () => {
        await saving
        await mkdir(path.dirname(file), { recursive: true })
        const temporary = `${file}.tmp`
        await writeFile(temporary, content)
        await rename(temporary, file)
      })()
      return saving
    },
  }
}
