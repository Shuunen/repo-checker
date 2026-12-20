import { toast } from '@heroui/react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useLocation } from 'wouter'
import type { ProjectAction } from '../../shared/action.ts'
import type { Project } from '../../shared/project.ts'
import { projectHref } from '../dashboard/rows.ts'
import { refreshProject } from '../project/refresh-project.ts'
import { postIgnoreProject } from './api/ignore-project.ts'

/** The action chosen in the menu, and how many times one was chosen, so choosing the same action again opens its dialog again */
interface Choice {
  /** The action */
  action: ProjectAction
  /** How many times an action was chosen, the key of the dialog */
  count: number
}

/**
 * What the Actions menu of a project does with a choice: open the project page, open GitHub, ignore the project or stop ignoring it, or keep the action, whose dialog then opens
 * @param project - the project of the menu
 * @returns the chosen action, and what handles a choice
 * @example const { choice, handleChoice } = useMenuChoice(project)
 */
export function useMenuChoice(project: Readonly<Project>) {
  const [choice, setChoice] = useState<Choice>()
  const [, navigate] = useLocation()
  const client = useQueryClient()
  const ignore = useMutation({
    mutationFn: (isIgnored: boolean) => postIgnoreProject(project.name, isIgnored),
    onError: error => toast.danger(error.message),
    onSuccess: (_result, isIgnored) => {
      toast.success(isIgnored ? `Ignoring ${project.name}` : `${project.name} is not ignored any more`)
      return refreshProject(client, project.name)
    },
  })
  const handleChoice = (key: unknown) => {
    if (key === 'open-project') navigate(projectHref(project.name))
    else if (key === 'open-github' && project.github !== undefined) globalThis.open(`https://github.com/${project.github.owner}/${project.github.name}`, '_blank', 'noopener,noreferrer')
    else if (key === 'ignore-project' || key === 'unignore-project') ignore.mutate(key === 'ignore-project')
    else setChoice(previous => ({ action: key as ProjectAction, count: (previous?.count ?? 0) + 1 }))
  }
  return { choice, handleChoice }
}
