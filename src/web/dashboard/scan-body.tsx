import { filterById, type FilterId } from './filters.ts'
import { ListToolbar } from './list-toolbar.tsx'
import { applyView, type ListView } from './list-view.ts'
import { ProjectsSection } from './projects-section.tsx'
import { toRows } from './rows.ts'
import { ScanFailure } from './scan-failure.tsx'
import type { ScanState } from './scan-state.ts'
import { sortRows } from './sort.ts'

/** What the body shows */
interface ScanBodyProps {
  /** The request error, when the scan could not start */
  error: Error | null
  /** The selected filter */
  filterId: FilterId
  /** True while the scan streams */
  isScanning: boolean
  /** Changes the view of the list */
  onView: (view: ListView) => void
  /** The scan state */
  state: ScanState
  /** The view of the list */
  view: ListView
}

/**
 * The page body: the failure when the scan stopped, otherwise the search field and the table of the selected filter, titled after the filter
 * @param props - the props
 * @returns the body
 */
export function ScanBody({ error, filterId, isScanning, onView, state, view }: Readonly<ScanBodyProps>) {
  const failure = state.failure ?? error?.message
  if (failure !== undefined) return <ScanFailure message={failure} />
  const inFilter = state.projects.filter(result => filterById(filterId).matches(result))
  const rows = sortRows(toRows(applyView(inFilter, view)), view.sort)
  return (
    <>
      <ListToolbar onSearch={search => onView({ ...view, search })} search={view.search} />
      <ProjectsSection title={filterById(filterId).title} isScanning={isScanning} onSort={sort => onView({ ...view, sort })} rows={rows} sort={view.sort} target={state.target} />
    </>
  )
}
