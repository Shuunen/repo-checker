import type { SplitRules } from '../inventory/check-project.ts'
import type { ActionOptions } from './action-options.ts'
import type { Actions } from './actions-contract.ts'
import { deleteLocalBranches, previewDeleteBranches } from './delete/delete-branches.ts'
import { deleteClone, previewDeleteClone } from './delete/delete-clone.ts'
import { deleteFork, previewDeleteFork } from './delete/delete-fork.ts'
import { deleteProject, previewDeleteProject } from './delete/delete-project.ts'
import { discardClone, previewDiscard } from './delete/discard.ts'
import { fixFiles, previewFixFiles } from './fix/fix-files.ts'
import { fixGit, previewFixGit } from './fix/fix-git.ts'

/** The actions that show what they would do before they are confirmed: the delete of the local branches, the delete of a clone, the delete of a fork, the delete of a whole project, the discard, the file fixes and the git fixes */
export type PreviewedActions = Pick<Actions, 'deleteBranches' | 'deleteClone' | 'deleteFork' | 'deleteProject' | 'discard' | 'fixFiles' | 'fixGit' | 'previewDeleteBranches' | 'previewDeleteClone' | 'previewDeleteFork' | 'previewDeleteProject' | 'previewDiscard' | 'previewFixFiles' | 'previewFixGit'>

/**
 * Build the actions that show what they would do first, each one proves again before it acts
 * @param options - reads what an action needs for a project, the owner is read when an action runs
 * @param rules - the rules split by flavor, the file rules plan the file fixes
 * @returns the actions
 * @example const actions = createPreviewedActions(options, rules)
 */
export function createPreviewedActions(options: (name: string) => Promise<ActionOptions>, rules: SplitRules): PreviewedActions {
  return {
    deleteBranches: async (name, fingerprint) => deleteLocalBranches({ ...(await options(name)), fingerprint }),
    deleteClone: async name => deleteClone(await options(name)),
    deleteFork: async name => deleteFork(await options(name)),
    deleteProject: async (name, fingerprint) => deleteProject({ ...(await options(name)), fingerprint }),
    discard: async (name, fingerprint) => discardClone({ ...(await options(name)), fingerprint }),
    fixFiles: async (name, fingerprint, run = {}) => fixFiles({ ...(await options(name)), ...run, fingerprint, rules, withRemote: true }),
    fixGit: async (name, fingerprint) => fixGit({ ...(await options(name)), fingerprint }),
    previewDeleteBranches: async name => previewDeleteBranches(await options(name)),
    previewDeleteClone: async name => previewDeleteClone(await options(name)),
    previewDeleteFork: async name => previewDeleteFork(await options(name)),
    previewDeleteProject: async name => previewDeleteProject(await options(name)),
    previewDiscard: async name => previewDiscard(await options(name)),
    previewFixFiles: async (name, rule) => previewFixFiles({ ...(await options(name)), rule, rules, withRemote: true }),
    previewFixGit: async name => previewFixGit(await options(name)),
  }
}
