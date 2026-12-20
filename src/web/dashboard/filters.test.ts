import { aFinding, aProject } from '../test/fixtures.ts'
import { filterById, filters } from './filters.ts'

const notCloned = aFinding({ actions: ['clone'], ruleId: 'not-cloned', scope: 'project', severity: 'info' })
const results = [
  aProject('jozzo', [aFinding({ ruleId: 'archived-with-unsaved-work', scope: 'project', severity: 'error' })]),
  aProject('app', [aFinding({ severity: 'error' })]),
  aProject('finga', [notCloned], { local: undefined }),
  aProject('qbt', [aFinding({ actions: ['delete-fork'], ruleId: 'pristine-fork', scope: 'project', severity: 'info' })]),
  aProject('old', [], { github: { ...aProject('old').project.github, isArchived: true, isFork: true } as never }),
]

describe(filterById, () => {
  it.each([
    ['attention', ['jozzo', 'app', 'finga', 'qbt']],
    ['all', ['jozzo', 'app', 'finga', 'qbt', 'old']],
    ['not-cloned', ['finga']],
    ['forks', ['old']],
    ['archived', ['old']],
    ['ignored', []],
  ] as const)('%s keeps the right projects', (id, names) => {
    expect.hasAssertions()
    expect(results.filter(result => filterById(id).matches(result)).map(result => result.project.name)).toStrictEqual(names)
  })

  it('lists a repo without clone as not cloned, even when no finding says so (archived or long untouched)', () => {
    expect.hasAssertions()
    const quiet = aProject('quiet', [], { local: undefined })
    const noGithub = aProject('plain', [], { github: undefined, local: undefined })
    expect(filterById('not-cloned').matches(quiet)).toBe(true)
    expect(filterById('not-cloned').matches(noGithub)).toBe(false)
    expect(filterById('not-cloned').matches(aProject('cloned'))).toBe(false)
  })

  it('falls back on the first tab for an unknown id', () => {
    expect.hasAssertions()
    expect(filterById('nope' as never)).toBe(filters[0])
  })
})

describe('the ignored projects', () => {
  const ignored = { ...(results[1] as (typeof results)[number]), isIgnored: true }

  it('are left out of Needs attention, they need none, and listed in the others', () => {
    expect.hasAssertions()
    expect(filterById('attention').matches(ignored)).toBe(false)
    expect(filterById('all').matches(ignored)).toBe(true)
    expect(filterById('ignored').matches(ignored)).toBe(true)
  })

  it('open on Needs attention, then list every project', () => {
    expect.hasAssertions()
    expect(filters.map(filter => filter.id).slice(0, 2)).toStrictEqual(['attention', 'all'])
  })
})
