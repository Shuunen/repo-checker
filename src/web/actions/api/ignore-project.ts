import { type ActionResult, refused } from '../../../shared/action.ts'

/**
 * Ask the server to ignore a project, or to stop ignoring it. The `x-repo-check` header is required by the server for any request that changes something
 * @param name - the repo name
 * @param isIgnored - true to ignore the project, false to list it with the others again
 * @throws {Error} with the reason when the server refused it or it failed
 * @example await postIgnoreProject('finga', true)
 */
export async function postIgnoreProject(name: string, isIgnored: boolean) {
  const response = await fetch(`/api/projects/${encodeURIComponent(name)}/ignore-project?ignored=${String(isIgnored)}`, { headers: { 'x-repo-check': '1' }, method: 'POST' })
  const result = await (response.json().catch((): ActionResult => refused(`the server answered HTTP ${response.status}`)) as Promise<ActionResult>)
  if (!result.ok) throw new Error(result.reason)
}
