import { ProjectTable } from './project-table.tsx'
import type { ProjectRow } from './rows.ts'
import { SectionTitle } from './section-title.tsx'
import type { Sort } from './sort.ts'

/** What `ProjectsSection` shows and does */
interface ProjectsSectionProps {
  /** True while the scan streams, the empty table then says it is scanning */
  isScanning: boolean
  /** Called with the new sort */
  onSort: (sort: Sort) => void
  /** The rows, already sorted */
  rows: readonly ProjectRow[]
  /** The sort of the columns */
  sort: Sort
  /** The folder of projects, where a clone goes */
  target: string
  /** The title, it says what the selected tab lists */
  title: string
}

/**
 * The table of the page: its title, which says what the selected tab lists, with how many projects it lists, then the table
 * @param props - the props
 * @returns the section
 */
export function ProjectsSection({ isScanning, onSort, rows, sort, target, title }: Readonly<ProjectsSectionProps>) {
  return (
    <section className="flex flex-col gap-2" data-testid="projects-section">
      <SectionTitle count={rows.length} title={title} />
      <ProjectTable isScanning={isScanning} onSort={onSort} rows={rows} sort={sort} target={target} />
    </section>
  )
}
