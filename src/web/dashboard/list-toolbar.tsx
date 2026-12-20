import { SearchField } from '@heroui/react'

/** What `ListToolbar` shows and does */
interface ListToolbarProps {
  /** Called with the text typed */
  onSearch: (search: string) => void
  search: string
}

/**
 * The toolbar above the table: a search field on the project name, it filters both tables
 * @param props - the props
 * @returns the toolbar
 */
export function ListToolbar({ onSearch, search }: Readonly<ListToolbarProps>) {
  return (
    <div className="flex items-center gap-4" data-testid="list-toolbar">
      <SearchField aria-label="Search projects" className="w-80" onChange={onSearch} value={search}>
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input data-testid="search-input" placeholder="Search projects…" />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
    </div>
  )
}
