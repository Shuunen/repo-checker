import type { ScanProject } from '../../shared/scan-event.ts'

/** One filter tab */
interface ProjectFilter {
  /** The key */
  id: string
  /** The label of the tab */
  label: string
  /** Tell if a project belongs to it */
  matches: (result: Readonly<ScanProject>) => boolean
  /** The title of the table of the tab, which says what it lists */
  title: string
}

/**
 * Tell if a project is on GitHub but has no local clone, like the "not cloned" pill of its row. The `not-cloned` finding is not the test: it leaves out the archived repos and the ones untouched for a long time
 * @param result - the project result
 * @returns true when it is not cloned
 */
function isNotCloned({ project }: Readonly<ScanProject>) {
  return project.github !== undefined && project.local === undefined
}

/** The filter tabs, in order. Each lists everything it matches, the ignored and archived projects too, but Needs attention which leaves the ignored ones out: they need none */
export const filters = [
  { id: 'attention', label: 'Needs attention', matches: ({ findings, isIgnored }) => !isIgnored && findings.length > 0, title: 'Projects needing attention' },
  { id: 'all', label: 'All projects', matches: () => true, title: 'All projects' },
  { id: 'not-cloned', label: 'Not cloned', matches: result => isNotCloned(result), title: 'Not cloned projects' },
  { id: 'forks', label: 'Forks', matches: ({ project }) => project.github?.isFork === true, title: 'Forked projects' },
  { id: 'archived', label: 'Archived', matches: ({ project }) => project.github?.isArchived === true, title: 'Archived projects' },
  { id: 'ignored', label: 'Ignored', matches: ({ isIgnored }) => isIgnored, title: 'Ignored projects' },
] as const satisfies readonly ProjectFilter[]

/** The key of a filter tab */
export type FilterId = (typeof filters)[number]['id']

/**
 * Find a filter tab
 * @param id - the key
 * @returns the entry, the first one for an unknown key
 */
export function filterById(id: FilterId) {
  return filters.find(filter => filter.id === id) ?? filters[0]
}
