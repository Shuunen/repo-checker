import { Dropdown } from '@heroui/react'
import { Eye, EyeOff } from 'lucide-react'

/** What `IgnoreProjectItem` shows */
interface IgnoreProjectItemProps {
  /** True when the project is ignored, the item then lists it with the others again */
  isIgnored: boolean
}

/**
 * The menu item that ignores a project, or stops ignoring it. Its id is `ignore-project` or `unignore-project`, the menu runs it without a dialog
 * @param props - the props
 * @returns the item
 */
export function IgnoreProjectItem({ isIgnored }: Readonly<IgnoreProjectItemProps>) {
  const id = isIgnored ? 'unignore-project' : 'ignore-project'
  const Icon = isIgnored ? Eye : EyeOff
  const label = isIgnored ? 'Stop ignoring project' : 'Ignore project'
  return (
    <Dropdown.Item className="data-[focused=true]:bg-background/50! data-[hovered=true]:bg-background/50!" data-testid={`menu-${id}`} id={id} textValue={label}>
      <Icon aria-hidden="true" size={16} />
      {label}
    </Dropdown.Item>
  )
}
