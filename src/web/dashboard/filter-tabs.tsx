import { Tabs } from '@heroui/react'
import type { Key } from 'react'
import type { ScanProject } from '../../shared/scan-event.ts'
import { FilterTab } from './filter-tab.tsx'
import { type FilterId, filters } from './filters.ts'

/** What `FilterTabs` shows and does */
interface FilterTabsProps {
  /** The selected filter */
  active: FilterId
  /** Called with the filter clicked */
  onSelect: (id: FilterId) => void
  projects: readonly ScanProject[]
}

/**
 * The filter tabs under the app bar, one tab per filter with its count. The selected tab has a colored background that slides to the tab picked, so the list is seen as a filtered view
 * @param props - the props
 * @returns the tabs
 */
export function FilterTabs({ active, onSelect, projects }: Readonly<FilterTabsProps>) {
  return (
    <nav aria-label="Filters" className="px-8 pt-4">
      <Tabs onSelectionChange={(key: Key) => onSelect(key as FilterId)} selectedKey={active}>
        <Tabs.ListContainer>
          <Tabs.List aria-label="Filters">
            {filters.map(filter => (
              <FilterTab count={projects.filter(project => filter.matches(project)).length} id={filter.id} key={filter.id} label={filter.label} />
            ))}
          </Tabs.List>
        </Tabs.ListContainer>
      </Tabs>
    </nav>
  )
}
