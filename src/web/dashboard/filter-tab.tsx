import { Chip, Tabs } from '@heroui/react'
import type { FilterId } from './filters.ts'

/** What `FilterTab` shows */
interface FilterTabProps {
  /** How many projects match */
  count: number
  /** The filter key */
  id: FilterId
  /** The filter label */
  label: string
}

/**
 * One filter tab: the filter label and how many projects it holds. The colored background that shows the selected tab is the indicator of the tabs, it slides from a tab to the next
 * @param props - the props
 * @returns the tab
 */
export function FilterTab({ count, id, label }: Readonly<FilterTabProps>) {
  return (
    <Tabs.Tab className="gap-2" data-testid={`filter-${id}`} id={id}>
      {label}
      <Chip size="sm">{count}</Chip>
      <Tabs.Indicator />
    </Tabs.Tab>
  )
}
