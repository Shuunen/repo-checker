import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { invariant } from 'es-toolkit'
import { githubSlug, readClone, readClones } from './git.ts'
import { run } from './shell.ts'

const identity = ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false']
const fetch = { shouldFetch: true }

/**
 * Run git in a fixture folder, failing the test when git fails
 * @param folder - the folder
 * @param args - the git arguments
 * @returns the output
 */
async function git(folder: string, ...args: readonly string[]) {
  const result = await run('git', [...identity, ...args], folder)
  invariant(result.ok, `git ${args.join(' ')} failed: ${result.stderr}`)
  return result.stdout
}

/**
 * Create a workspace with a bare origin, a seed clone that pushed one commit, and a fresh clone named app, removed when the test ends
 * @returns the workspace, seed and app paths
 */
async function makeWorkspace() {
  const workspace = await mkdtemp(path.join(tmpdir(), 'repo-check-git-'))
  // on Windows an antivirus or a git process can still hold a folder for a moment, so the removal is retried
  onTestFinished(() => rm(workspace, { force: true, maxRetries: 10, recursive: true, retryDelay: 200 }))
  await git(workspace, 'init', '--quiet', '--bare', '--initial-branch=main', 'origin.git')
  await git(workspace, 'clone', '--quiet', 'origin.git', 'seed')
  const seed = path.join(workspace, 'seed')
  await writeFile(path.join(seed, 'README.md'), '# app\n')
  await git(seed, 'add', '.')
  await git(seed, 'commit', '--quiet', '-m', 'init')
  await git(seed, 'push', '--quiet', 'origin', 'main')
  await git(workspace, 'clone', '--quiet', 'origin.git', 'app')
  return { app: path.join(workspace, 'app'), seed, workspace }
}

describe('git inventory', () => {
  it('reads a clean clone', async () => {
    expect.hasAssertions()
    const { app, workspace } = await makeWorkspace()
    const clone = await readClone(app, fetch)
    expect(clone).toMatchObject({ changedFiles: [], currentBranch: 'main', fetchFailed: false, folderName: 'app', localOnlyBranches: [], origin: path.join(workspace, 'origin.git').split(path.sep).join('/'), problem: undefined, slug: undefined, stashes: [], unpushed: [] })
    expect(clone.branches).toStrictEqual([{ ahead: 0, behind: 0, isGone: false, isMerged: true, lastCommitAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/u) as string, name: 'main', tip: expect.stringMatching(/^[\da-f]{40}$/u) as string, upstream: 'origin/main' }])
  })

  it('tells which branches are merged and how old their last commit is, locally and on the remote', async () => {
    expect.hasAssertions()
    const { app, seed } = await makeWorkspace()
    await git(app, 'switch', '--quiet', '-c', 'done')
    await git(app, 'push', '--quiet', '-u', 'origin', 'done')
    await git(app, 'switch', '--quiet', '-c', 'open')
    await git(app, 'commit', '--quiet', '--allow-empty', '-m', 'wip')
    await git(app, 'push', '--quiet', '-u', 'origin', 'open')
    await git(seed, 'commit', '--quiet', '--allow-empty', '-m', 'more')
    const clone = await readClone(app, fetch)
    expect(clone.branches.map(branch => [branch.name, branch.isMerged])).toStrictEqual([
      ['done', true],
      ['main', true],
      ['open', false],
    ])
    expect(clone.remoteBranches?.map(branch => [branch.name, branch.isMerged])).toStrictEqual([
      ['done', true],
      ['main', true],
      ['open', false],
    ])
    expect(clone.remoteBranches?.[0]?.lastCommitAt).toMatch(/^\d{4}-\d{2}-\d{2}T/u)
  })

  it('reads the last tag and the commits since', async () => {
    expect.hasAssertions()
    const { app, seed } = await makeWorkspace()
    await expect(readClone(app, fetch)).resolves.toMatchObject({ lastTag: undefined })
    await git(seed, 'tag', 'v1.0.0')
    await git(seed, 'push', '--quiet', 'origin', 'v1.0.0')
    await git(app, 'fetch', '--quiet', '--tags')
    await git(app, 'commit', '--quiet', '--allow-empty', '-m', 'after the tag')
    const clone = await readClone(app, fetch)
    expect(clone.lastTag).toStrictEqual({ at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/u) as string, commitsSince: 1, name: 'v1.0.0' })
  })

  it('lists uncommitted and untracked files', async () => {
    expect.hasAssertions()
    const { app } = await makeWorkspace()
    await writeFile(path.join(app, 'notes.txt'), 'todo')
    await writeFile(path.join(app, 'README.md'), '# changed\n')
    await expect(readClone(app, fetch)).resolves.toMatchObject({ changedFiles: [' M README.md', '?? notes.txt'] })
  })

  it('lists unpushed commits', async () => {
    expect.hasAssertions()
    const { app } = await makeWorkspace()
    await git(app, 'commit', '--quiet', '--allow-empty', '-m', 'local work')
    const clone = await readClone(app, fetch)
    expect(clone.branches[0]?.ahead).toBe(1)
    expect(clone.unpushed).toStrictEqual([{ branch: 'main', subjects: ['local work'] }])
  })

  it('sees remote commits only after a fetch', async () => {
    expect.hasAssertions()
    const { app, seed } = await makeWorkspace()
    await git(seed, 'commit', '--quiet', '--allow-empty', '-m', 'remote work')
    await git(seed, 'push', '--quiet', 'origin', 'main')
    const before = await readClone(app, { shouldFetch: false })
    expect(before.branches[0]?.behind).toBe(0)
    const after = await readClone(app, fetch)
    expect(after.branches[0]?.behind).toBe(1)
  })

  it('fast forwards a clone that is only behind, when asked', async () => {
    expect.hasAssertions()
    const { app, seed } = await makeWorkspace()
    await git(seed, 'commit', '--quiet', '--allow-empty', '-m', 'remote work')
    await git(seed, 'push', '--quiet', 'origin', 'main')
    const clone = await readClone(app, { shouldFetch: true, shouldPull: true })
    expect(clone.branches[0]?.behind).toBe(0)
    await expect(git(app, 'log', '-1', '--format=%s')).resolves.toContain('remote work')
  })

  it('does not pull a clone with uncommitted files, with unpushed commits, or when not asked', async () => {
    expect.hasAssertions()
    const dirty = await makeWorkspace()
    await git(dirty.seed, 'commit', '--quiet', '--allow-empty', '-m', 'remote work')
    await git(dirty.seed, 'push', '--quiet', 'origin', 'main')
    await expect(readClone(dirty.app, fetch)).resolves.toMatchObject({ branches: [expect.objectContaining({ behind: 1 })] })
    await writeFile(path.join(dirty.app, 'notes.txt'), 'todo')
    await expect(readClone(dirty.app, { shouldFetch: true, shouldPull: true })).resolves.toMatchObject({ branches: [expect.objectContaining({ behind: 1 })] })
    const diverged = await makeWorkspace()
    await git(diverged.app, 'commit', '--quiet', '--allow-empty', '-m', 'local work')
    await git(diverged.seed, 'commit', '--quiet', '--allow-empty', '-m', 'remote work')
    await git(diverged.seed, 'push', '--quiet', 'origin', 'main')
    await expect(readClone(diverged.app, { shouldFetch: true, shouldPull: true })).resolves.toMatchObject({ branches: [expect.objectContaining({ ahead: 1, behind: 1 })] })
  })

  it('lists the stash', async () => {
    expect.hasAssertions()
    const { app } = await makeWorkspace()
    await writeFile(path.join(app, 'README.md'), '# wip\n')
    await git(app, 'stash', '--quiet')
    const head = await git(app, 'rev-parse', '--short', 'HEAD')
    await expect(readClone(app, fetch)).resolves.toMatchObject({ changedFiles: [], stashes: [`stash@{0}: WIP on main: ${head.trim()} init`] })
  })

  it('lists branches without upstream and branches whose upstream was deleted', async () => {
    expect.hasAssertions()
    const { app, seed } = await makeWorkspace()
    await git(app, 'switch', '--quiet', '-c', 'gone')
    await git(app, 'push', '--quiet', '-u', 'origin', 'gone')
    await git(seed, 'push', '--quiet', 'origin', '--delete', 'gone')
    await git(app, 'switch', '--quiet', '-c', 'local')
    const clone = await readClone(app, fetch)
    expect(clone.currentBranch).toBe('local')
    expect(clone.localOnlyBranches).toStrictEqual(['gone', 'local'])
    expect(clone.branches.find(branch => branch.name === 'gone')?.isGone).toBe(true)
  })

  // Value: protects=commits of a detached HEAD that are on no branch count as unpushed work; fails_when=readDetached is dropped or skips the HEAD; why_new=a detached clone read as clean; seam=none; no_claim=none beyond protects
  it('lists the commits of a detached HEAD that are on no branch, and none when HEAD sits on a known commit', async () => {
    expect.hasAssertions()
    const { app } = await makeWorkspace()
    await git(app, 'switch', '--quiet', '--detach')
    await expect(readClone(app, fetch)).resolves.toMatchObject({ currentBranch: '', unpushed: [] })
    await git(app, 'commit', '--quiet', '--allow-empty', '-m', 'lost work')
    await expect(readClone(app, fetch)).resolves.toMatchObject({ currentBranch: '', unpushed: [{ branch: 'HEAD', subjects: ['lost work'] }] })
  })

  // Value: protects=a clone git cannot read is flagged unreadable, never read as clean; fails_when=git failures are swallowed into empty lists again; why_new=gitLines turned any failure into []; seam=none; no_claim=other kinds of corruption
  it('flags a clone whose state git cannot read', async () => {
    expect.hasAssertions()
    const { app } = await makeWorkspace()
    await writeFile(path.join(app, '.git', 'index'), 'not an index')
    const clone = await readClone(app, fetch)
    expect(clone).toMatchObject({ changedFiles: [], problem: 'unreadable', unreadable: expect.stringContaining('git status') as string })
  })

  it('flags a failed fetch', async () => {
    expect.hasAssertions()
    const { app, workspace } = await makeWorkspace()
    await git(app, 'remote', 'set-url', 'origin', path.join(workspace, 'missing.git'))
    await expect(readClone(app, fetch)).resolves.toMatchObject({ fetchFailed: true, problem: undefined })
  })

  it('reads the slug of the fork remote, when the clone has one', async () => {
    expect.hasAssertions()
    const { app } = await makeWorkspace()
    await expect(readClone(app, fetch)).resolves.not.toHaveProperty('forkSlug')
    await git(app, 'remote', 'add', 'fork', 'git@github.com:Shuunen/lib.git')
    await expect(readClone(app, fetch)).resolves.toMatchObject({ forkSlug: 'shuunen/lib' })
  })

  it('flags a folder that is not a git repo, and a repo without origin', async () => {
    expect.hasAssertions()
    const { workspace } = await makeWorkspace()
    await mkdir(path.join(workspace, 'plain'))
    await git(workspace, 'init', '--quiet', 'no-origin')
    await expect(readClone(path.join(workspace, 'plain'), fetch)).resolves.toMatchObject({ folderName: 'plain', problem: 'no-git' })
    await expect(readClone(path.join(workspace, 'no-origin'), fetch)).resolves.toMatchObject({ problem: 'no-origin' })
  })

  it('reads every visible sub folder in folder mode, and the target alone in single project mode', async () => {
    expect.hasAssertions()
    const { app, workspace } = await makeWorkspace()
    await mkdir(path.join(workspace, '.hidden'))
    await writeFile(path.join(workspace, 'file.txt'), 'not a folder')
    const clones = await readClones(workspace, { shouldFetch: false })
    expect(clones.map(clone => [clone.folderName, clone.problem])).toStrictEqual([
      ['app', undefined],
      ['origin.git', 'no-git'],
      ['seed', undefined],
    ])
    await expect(readClones(app, { shouldFetch: false })).resolves.toMatchObject([{ folderName: 'app' }])
  })
})

describe('github slug', () => {
  it.each([
    ['git@github.com:Shuunen/repo-checker.git', 'shuunen/repo-checker'],
    ['https://github.com/Shuunen/repo-checker', 'shuunen/repo-checker'],
    ['https://github.com/Shuunen/my.repo.git/', 'shuunen/my.repo'],
    ['ssh://git@github.com/Shuunen/x.git', 'shuunen/x'],
    ['https://gitlab.com/Shuunen/x.git', undefined],
    ['/tmp/origin.git', undefined],
  ])('%s gives %s', (url, slug) => {
    expect.hasAssertions()
    expect(githubSlug(url)).toBe(slug)
  })
})
