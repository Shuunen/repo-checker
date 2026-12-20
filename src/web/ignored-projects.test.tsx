import { fireEvent, screen, waitFor } from '@testing-library/react'
import type { ScanEvent } from '../shared/scan-event.ts'
import { aFinding, aProject, scanRequest, stubApi } from './test/fixtures.ts'
import { renderApp } from './test/render-app.tsx'

const jozzo = aProject('jozzo', [aFinding({ actions: ['unarchive-push'], messageId: 'unsaved', ruleId: 'archived-with-unsaved-work', scope: 'project', severity: 'error' })])
const scanEvents: ScanEvent[] = [
  { isNitpick: false, target: '/projects', type: 'started' },
  { result: jozzo, type: 'project' },
  { durationMs: 1500, isSingle: false, owner: 'owner', type: 'done' },
]

/**
 * The scan events of some projects
 * @param results - the project results
 * @returns the events
 */
function eventsOf(...results: ReturnType<typeof aProject>[]): ScanEvent[] {
  return [{ isNitpick: false, target: '/projects', type: 'started' }, ...results.map(result => ({ result, type: 'project' as const })), { durationMs: 10, isSingle: false, owner: 'owner', type: 'done' }]
}

describe('ignored projects', () => {
  it('are listed in All projects with an ignored pill, and left out of Needs attention', async () => {
    expect.hasAssertions()
    const old = { ...aProject('old', [aFinding()]), isIgnored: true }
    renderApp(scanRequest(eventsOf(jozzo, old)))
    await screen.findByTestId('row-jozzo')
    expect(screen.getByTestId('projects-section').textContent).toContain('All projects (2 projects)')
    expect(screen.getByTestId('row-old').textContent).toContain('ignored')
    expect(screen.getByTestId('row-jozzo').textContent).not.toContain('ignored')
    fireEvent.click(screen.getByTestId('filter-attention'))
    expect(screen.getByTestId('projects-section').textContent).toContain('Projects needing attention (1 project)')
    expect(screen.queryByTestId('row-old')).toBeNull()
  })

  it('open on Needs attention, which tells what it lists', async () => {
    expect.hasAssertions()
    const events = eventsOf(jozzo, aProject('fine'))
    renderApp(scanRequest(events), '/', { shouldKeepDefaultFilter: true })
    await screen.findByTestId('row-jozzo')
    expect(screen.queryByTestId('row-fine')).toBeNull()
    expect(screen.getByTestId('filter-attention').getAttribute('aria-selected')).toBe('true')
  })

  it('are listed with the not cloned, fork, archived and ignored projects in their tab, titled after it', async () => {
    expect.hasAssertions()
    const github = { ...aProject('old').project.github, isArchived: true, isFork: true } as never
    const notClonedOld = aProject('old', [aFinding({ ruleId: 'not-cloned', scope: 'project', severity: 'info' })], { github, local: undefined })
    const ignoredOld = { ...notClonedOld, isIgnored: true }
    const events = eventsOf(ignoredOld, aProject('fine'))
    renderApp(scanRequest(events))
    await screen.findByTestId('row-fine')
    expect(screen.getByTestId('filter-ignored').textContent).toBe('Ignored1')
    for (const [tab, title] of [
      ['not-cloned', 'Not cloned projects'],
      ['forks', 'Forked projects'],
      ['archived', 'Archived projects'],
      ['ignored', 'Ignored projects'],
    ] as const) {
      fireEvent.click(screen.getByTestId(`filter-${tab}`))
      expect(screen.getByTestId('projects-section').textContent).toContain(`${title} (1 project)`)
      expect(screen.getByTestId('row-old')).toBeDefined()
    }
  })

  it('has an empty Ignored tab when no project is ignored', async () => {
    expect.hasAssertions()
    renderApp(scanRequest(scanEvents))
    await screen.findByTestId('row-jozzo')
    fireEvent.click(screen.getByTestId('filter-ignored'))
    expect(screen.getByText('No project here')).toBeDefined()
  })

  it('are searched like the others', async () => {
    expect.hasAssertions()
    const old = { ...aProject('old'), isIgnored: true }
    const events = eventsOf(jozzo, old)
    renderApp(scanRequest(events))
    await screen.findByTestId('row-jozzo')
    fireEvent.change(screen.getByTestId('search-input'), { target: { value: 'OLD' } })
    expect(screen.queryByTestId('row-jozzo')).toBeNull()
    expect(screen.getByTestId('row-old')).toBeDefined()
  })

  it('is ignored from its Actions menu, then listed again from the menu of the ignored one', async () => {
    expect.hasAssertions()
    const fetchMock = stubApi({ rescan: Response.json({ ok: true, project: { ...jozzo, isIgnored: true }, target: '/projects' }) })
    renderApp(scanRequest(scanEvents))
    fireEvent.click(await screen.findByTestId('actions-jozzo'))
    fireEvent.click(await screen.findByTestId('menu-ignore-project'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/projects/jozzo/ignore-project?ignored=true', { headers: { 'x-repo-check': '1' }, method: 'POST' }))
    await waitFor(() => expect(screen.getByTestId('row-jozzo').textContent).toContain('ignored'))
    fireEvent.click(screen.getByTestId('actions-jozzo'))
    const item = await screen.findByTestId('menu-unignore-project')
    expect(item.textContent).toBe('Stop ignoring project')
    fireEvent.click(item)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/projects/jozzo/ignore-project?ignored=false', { headers: { 'x-repo-check': '1' }, method: 'POST' }))
  })

  it('shows why a project could not be ignored', async () => {
    expect.hasAssertions()
    stubApi({ action: Response.json({ ok: false, reason: 'cannot save' }, { status: 409 }) })
    renderApp(scanRequest(scanEvents))
    fireEvent.click(await screen.findByTestId('actions-jozzo'))
    fireEvent.click(await screen.findByTestId('menu-ignore-project'))
    const message = await screen.findByText('cannot save')
    expect(message).toBeDefined()
  })

  it('says so when the server answers something else than JSON', async () => {
    expect.hasAssertions()
    stubApi({ action: new Response('oops', { status: 500 }) })
    renderApp(scanRequest(scanEvents))
    fireEvent.click(await screen.findByTestId('actions-jozzo'))
    fireEvent.click(await screen.findByTestId('menu-ignore-project'))
    const message = await screen.findByText('the server answered HTTP 500')
    expect(message).toBeDefined()
  })
})
