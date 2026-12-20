import type { GithubRepo, LocalClone } from '../../shared/project.ts'
import { matchProjects } from './match.ts'

/**
 * Build a clean local clone
 * @param folderName - the folder name
 * @param slug - the GitHub slug of its origin
 * @returns the clone
 */
function clone(folderName: string, slug: string | undefined): LocalClone {
  return {
    branches: [],
    changedFiles: [],
    currentBranch: 'master',
    fetchFailed: false,
    folderName,
    localOnlyBranches: [],
    origin: slug === undefined ? undefined : `git@github.com:${slug}.git`,
    path: `/projects/${folderName}`,
    problem: slug === undefined ? 'no-git' : undefined,
    slug,
    stashes: [],
    unpushed: [],
  }
}

/**
 * Build a GitHub repo of Shuunen
 * @param name - the repo name
 * @returns the repo
 */
function repo(name: string): GithubRepo {
  return {
    defaultBranch: 'master',
    description: 'a repo',
    forkStatus: undefined,
    hasLicense: true,
    homepage: 'https://example.com',
    isArchived: false,
    isFork: false,
    isPrivate: false,
    name,
    openItems: 0,
    owner: 'Shuunen',
    pullRequests: undefined,
    pushedAt: '2026-01-01T00:00:00Z',
    slug: `shuunen/${name.toLowerCase()}`,
    topics: ['tool'],
  }
}

describe('project matching', () => {
  it('matches clones and repos by origin, and lists the repos without clone', () => {
    expect.hasAssertions()
    const projects = matchProjects([clone('jozzo-local', 'shuunen/jozzo')], [repo('Jozzo'), repo('finga')], 'Shuunen')
    expect(projects.map(project => [project.name, project.local?.folderName, project.github?.name])).toStrictEqual([
      ['finga', undefined, 'finga'],
      ['Jozzo', 'jozzo-local', 'Jozzo'],
    ])
  })

  it('keeps a clone whose origin points to a missing repo of the owner, without github', () => {
    expect.hasAssertions()
    expect(matchProjects([clone('gone', 'shuunen/gone')], [], 'shuunen')).toStrictEqual([{ github: undefined, isOtherOwner: false, local: clone('gone', 'shuunen/gone'), name: 'gone' }])
  })

  it('matches a clone of an upstream repo with the owner fork of its fork remote, one project only', () => {
    expect.hasAssertions()
    const upstream = { ...clone('lib-local', 'someone/lib'), forkSlug: 'shuunen/lib' }
    const projects = matchProjects([upstream], [repo('lib')], 'Shuunen')
    expect(projects).toMatchObject([{ github: { name: 'lib' }, isOtherOwner: false, local: { folderName: 'lib-local' }, name: 'lib' }])
  })

  it('keeps a clone of another owner when its fork remote is not a repo of the owner', () => {
    expect.hasAssertions()
    const upstream = { ...clone('lib', 'someone/lib'), forkSlug: 'shuunen/missing' }
    expect(matchProjects([upstream], [], 'Shuunen')).toMatchObject([{ github: undefined, isOtherOwner: true, name: 'lib' }])
  })

  it('marks the clones of another owner', () => {
    expect.hasAssertions()
    expect(matchProjects([clone('lib', 'someone/lib')], [], 'Shuunen')).toMatchObject([{ github: undefined, isOtherOwner: true, name: 'lib' }])
  })

  it('treats an origin that is not on GitHub as another owner', () => {
    expect.hasAssertions()
    const gitlab = { ...clone('lab', 'x/lab'), origin: 'https://gitlab.com/x/lab.git', slug: undefined }
    expect(matchProjects([gitlab], [], 'Shuunen')).toMatchObject([{ github: undefined, isOtherOwner: true, name: 'lab' }])
  })

  it("counts every clone as the owner's when there is no owner", () => {
    expect.hasAssertions()
    expect(matchProjects([clone('lib', 'someone/lib')], [], undefined)).toMatchObject([{ github: undefined, isOtherOwner: false, name: 'lib' }])
  })

  it('keeps a folder that is not a usable clone, under its folder name', () => {
    expect.hasAssertions()
    expect(matchProjects([clone('migrate-to-base', undefined)], [], 'Shuunen')).toMatchObject([{ github: undefined, isOtherOwner: false, name: 'migrate-to-base' }])
  })
})
