import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createIgnoredProjects, neverIgnoredProjects } from './ignored-projects.ts'

/**
 * Run a test with a file in a folder that is removed after it
 * @param run - the test
 */
async function inFolder(run: (file: string) => Promise<void>) {
  const folder = await mkdtemp(path.join(tmpdir(), 'ignored-projects-'))
  try {
    await run(path.join(folder, 'nested', 'ignored-projects.json'))
  } finally {
    await rm(folder, { force: true, recursive: true })
  }
}

/**
 * Tell if finga is ignored by what the file holds
 * @param file - the file
 * @returns true when ignored
 */
async function isIgnoredOnDisk(file: string) {
  const ignored = await createIgnoredProjects(file)
  return ignored.isProjectIgnored('finga')
}

describe('never ignoring projects', () => {
  it('ignores nothing and saves nothing', async () => {
    expect.hasAssertions()
    await expect(neverIgnoredProjects.setProjectIgnored('finga', true)).resolves.toBeUndefined()
    expect(neverIgnoredProjects.isProjectIgnored('finga')).toBe(false)
  })
})

describe(createIgnoredProjects, () => {
  it('ignores a project, then stops ignoring it', () => {
    expect.hasAssertions()
    return inFolder(async file => {
      expect.hasAssertions()
      const ignored = await createIgnoredProjects(file)
      await ignored.setProjectIgnored('finga', true)
      expect(ignored.isProjectIgnored('finga')).toBe(true)
      expect(ignored.isProjectIgnored('jozzo')).toBe(false)
      await ignored.setProjectIgnored('finga', false)
      expect(ignored.isProjectIgnored('finga')).toBe(false)
    })
  })

  it('survives a restart, the file holds the sorted names', () => {
    expect.hasAssertions()
    return inFolder(async file => {
      expect.hasAssertions()
      const first = await createIgnoredProjects(file)
      await Promise.all([first.setProjectIgnored('jozzo', true), first.setProjectIgnored('finga', true)])
      expect(JSON.parse(await readFile(file, 'utf8'))).toStrictEqual(['finga', 'jozzo'])
      const restarted = await createIgnoredProjects(file)
      expect(restarted.isProjectIgnored('jozzo')).toBe(true)
    })
  })

  it('reads a broken or unexpected file as no ignored project', () => {
    expect.hasAssertions()
    return inFolder(async file => {
      expect.hasAssertions()
      await createIgnoredProjects(file).then(ignored => ignored.setProjectIgnored('finga', true))
      await writeFile(file, '{ not json')
      await expect(isIgnoredOnDisk(file)).resolves.toBe(false)
      await writeFile(file, '{"finga": true}')
      await expect(isIgnoredOnDisk(file)).resolves.toBe(false)
      await writeFile(file, '["finga", 3]')
      await expect(isIgnoredOnDisk(file)).resolves.toBe(true)
    })
  })
})
