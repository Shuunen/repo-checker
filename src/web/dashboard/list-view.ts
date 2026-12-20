import type { ScanProject } from '../../shared/scan-event.ts'
import { initialSort, type Sort } from './sort.ts'

/** What the user picked to look at the list, on top of the filter tab */
export interface ListView {
  /** The text typed in the search field, projects whose name holds it are kept, case ignored */
  search: string
  /** The column and the direction that order the rows */
  sort: Sort
}

/** The view when the page opens: every project */
export const initialListView: ListView = { search: '', sort: initialSort }

/**
 * Tell if the name of a project holds the search, case and surrounding spaces ignored
 * @param result - the project result
 * @param search - the text typed in the search field
 * @returns true when it holds it
 * @example matchesSearch(result, ' JOZ ')
 */
function matchesSearch(result: Readonly<ScanProject>, search: string) {
  return result.project.name.toLowerCase().includes(search.trim().toLowerCase())
}

/**
 * Keep the projects of a view: the ones whose name holds the search
 * @param results - the project results, already filtered by the filter tab
 * @param view - the view
 * @returns the projects to list
 * @example applyView(state.projects, initialListView)
 */
export function applyView(results: readonly ScanProject[], view: Readonly<ListView>) {
  return results.filter(result => matchesSearch(result, view.search))
}
