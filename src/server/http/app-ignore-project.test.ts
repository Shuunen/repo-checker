import type { Actions } from '../actions/actions-contract.ts'
import { app, worksFine } from '../test/app-fixtures.ts'
import type { ScanRunner } from './stream-scan.ts'

describe('ignore project', () => {
  it('ignores the project, only with the action header', async () => {
    expect.hasAssertions()
    const ignoreProject = vi.fn<Actions['ignoreProject']>(() => Promise.resolve({ message: 'ignoring', ok: true }))
    const actions: Actions = { ...worksFine, ignoreProject }
    const refused = await app(vi.fn<ScanRunner>(), import.meta.dirname, actions).request('http://127.0.0.1/api/projects/finga/ignore-project', { method: 'POST' })
    expect(refused.status).toBe(403)
    const response = await app(vi.fn<ScanRunner>(), import.meta.dirname, actions).request('http://127.0.0.1/api/projects/finga/ignore-project', { headers: { 'x-repo-check': '1' }, method: 'POST' })
    expect(response.status).toBe(200)
    expect(ignoreProject).toHaveBeenCalledExactlyOnceWith('finga', true)
  })

  it('stops ignoring the project with ignored=false', async () => {
    expect.hasAssertions()
    const ignoreProject = vi.fn<Actions['ignoreProject']>(() => Promise.resolve({ message: 'not ignored', ok: true }))
    await app(vi.fn<ScanRunner>(), import.meta.dirname, { ...worksFine, ignoreProject }).request('http://127.0.0.1/api/projects/finga/ignore-project?ignored=false', { headers: { 'x-repo-check': '1' }, method: 'POST' })
    expect(ignoreProject).toHaveBeenCalledExactlyOnceWith('finga', false)
  })
})
