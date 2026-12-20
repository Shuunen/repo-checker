import { aFinding, aProject } from '../test/fixtures.ts'
import { applyView, initialListView } from './list-view.ts'

const archived = aProject('old', [], { github: { ...aProject('old').project.github, isArchived: true } as never })
const results = [aProject('broken', [aFinding({ severity: 'error' })]), aProject('meh', [aFinding()]), aProject('fine'), archived]

describe(applyView, () => {
  it('lists every project in the initial view, the archived ones too', () => {
    expect.hasAssertions()
    expect(applyView(results, initialListView).map(result => result.project.name)).toStrictEqual(['broken', 'meh', 'fine', 'old'])
  })
})

describe('the search of a view', () => {
  it('keeps the projects whose name holds the text, case and spaces ignored', () => {
    expect.hasAssertions()
    expect(applyView(results, { ...initialListView, search: ' BRO ' }).map(result => result.project.name)).toStrictEqual(['broken'])
  })
})
