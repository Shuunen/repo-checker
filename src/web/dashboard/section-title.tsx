import { plural } from '../../shared/text.ts'

/** What `SectionTitle` shows */
interface SectionTitleProps {
  /** How many projects the section lists */
  count: number
  /** The title */
  title: string
}

/**
 * The title of a table of projects, with how many it lists in parentheses
 * @param props - the props
 * @returns the title
 */
export function SectionTitle({ count, title }: Readonly<SectionTitleProps>) {
  return (
    <h2 className="text-lg font-semibold">
      {title} <span className="text-muted text-sm font-normal">({plural(count, 'project')})</span>
    </h2>
  )
}
