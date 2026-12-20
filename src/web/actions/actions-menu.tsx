import { Button, Dropdown } from '@heroui/react'
import type { ActionKind } from '../../shared/action.ts'
import type { Project } from '../../shared/project.ts'
import { ActionItem } from './action-item.tsx'
import { ChosenButton } from './chosen-button.tsx'
import { ProjectItems } from './project-items.tsx'
import { OpensAtOnce } from './use-action-dialog.ts'
import { useMenuChoice } from './use-menu-choice.ts'

/** What `ActionsMenu` shows and does */
interface ActionsMenuProps {
  /** The actions the project offers */
  actions: readonly ActionKind[]
  /** True when the project is ignored */
  isIgnored: boolean
  /** True when a major dependency is outdated */
  isMajorOutdated: boolean
  /** The project */
  project: Project
  /** The folder of projects, where a clone goes */
  target: string
}

/**
 * The Actions menu of a row: a trigger that opens a menu next to it: Open project, Open on GitHub, one item per action, Archive on GitHub or Unarchive on GitHub, Ignore project or Stop ignoring project, then Delete project apart in its own section, with its long label and its icon. The confirmation of the chosen action is mounted next to the trigger only once its item is chosen (a table cell is rendered twice by the table, so mounting every dialog of every row made the menu slow), so the dialog survives the menu closing, and it opens at once
 * @param props - the props
 * @returns the trigger, the menu and the dialog of the chosen action
 */
export function ActionsMenu({ actions, isIgnored, isMajorOutdated, project, target }: Readonly<ActionsMenuProps>) {
  const { choice, handleChoice } = useMenuChoice(project)
  return (
    <>
      <Dropdown>
        <Button aria-label={`Actions of ${project.name}`} data-testid={`actions-${project.name}`} size="sm" variant="outline">
          Actions
        </Button>
        <Dropdown.Popover className="border-foreground/20 bg-surface-tertiary! border" placement="bottom end">
          <Dropdown.Menu onAction={handleChoice}>
            <Dropdown.Section>
              <ProjectItems actions={actions} isIgnored={isIgnored} isMajorOutdated={isMajorOutdated} project={project} />
            </Dropdown.Section>
            <Dropdown.Section className="border-foreground/20 mt-1 border-t pt-1">
              <ActionItem action="delete-project" project={project} />
            </Dropdown.Section>
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>
      {choice !== undefined && (
        <OpensAtOnce value>
          <ChosenButton actions={actions} chosen={choice.action} key={choice.count} project={project} target={target} />
        </OpensAtOnce>
      )}
    </>
  )
}
