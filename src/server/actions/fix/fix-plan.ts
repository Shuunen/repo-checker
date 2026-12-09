import type { FixPlan, FixStage, RemoteFix } from '../../../shared/action.ts'
import type { LocalClone } from '../../../shared/project.ts'
import { diskIo, type Io } from '../../engine/io.ts'
import { planAllFixes } from '../../engine/runner.ts'
import type { SplitRules } from '../../inventory/check-project.ts'
import { externalFlags } from '../../inventory/facts.ts'
import { getRepo } from '../../inventory/github.ts'
import type { ActionOptions } from '../action-options.ts'
import { fingerprintOf } from '../dialog-fingerprint.ts'
import { remoteOf } from './fix-remote.ts'

/** What fixing the files of a project needs */
export interface FixOptions extends ActionOptions {
  /** Only fix the findings of this rule, every fixable finding when left out */
  rule?: string | undefined
  /** The rules split by flavor, the file rules plan the fixes */
  rules: SplitRules
  /** True to also fix what lives on GitHub, the description of a repo that has none: the page asks for it, the command line never does */
  withRemote?: boolean
}

/** What fixing needs, with the fingerprint of the plan the user confirmed */
export interface ApplyOptions extends FixOptions {
  /** True to commit the written files and push them once the fixes are applied */
  commit?: boolean
  /** The fingerprint of the plan shown in the dialog */
  fingerprint: string
  /** Called when the fix enters a step, for the dialog to say what is going on */
  onStage?: ((stage: FixStage) => void) | undefined
}

/** The plan of a project: what can be written, which files already have uncommitted changes, and where */
export interface Plan {
  /** The clone */
  clone: LocalClone
  /** The files the fixes change */
  fixable: FixPlan[]
  /** The dev dependencies to install once the files are written */
  installs: string[]
  /** The files of the clone */
  io: Io
  /** What is set on GitHub besides the files, undefined when nothing is */
  remote: RemoteFix | undefined
  /** The files of the fixes that have uncommitted changes: the fix is made on the file as it is now, so it is merged into those changes */
  merged: string[]
  /** The flags that do not come from the files: the git user, the Node LTS and what GitHub says of the repo */
  flags: Awaited<ReturnType<typeof externalFlags>>
}

/** What git writes between the old and the new name of a renamed file */
const renameArrow = ' -> '

/** The `XY ` that starts each line of `git status --porcelain` */
const statusPrefix = 3

/**
 * The paths git reports as changed, from the `git status --porcelain` lines, like ` M a.ts`, `?? b.txt` or `R  old -> new`
 * @param lines - the lines
 * @returns the paths, relative to the clone
 */
export function changedPaths(lines: readonly string[]) {
  return new Set(
    lines.map(line => {
      const text = line.slice(statusPrefix)
      const arrow = text.lastIndexOf(renameArrow)
      return (arrow === -1 ? text : text.slice(arrow + renameArrow.length)).replaceAll('"', '')
    }),
  )
}

/**
 * Find the clone of the project: the target itself in single project mode, one of its folders otherwise. Like the scan, only a usable clone of the owner gets file checks
 * @param options - the action options
 * @param options.git - how the clones are read
 * @param options.name - the project name
 * @param options.owner - the GitHub owner
 * @param options.target - the folder of projects, or the project itself
 * @returns the clone, or the reason there is none
 */
export async function findClone({ git, name, owner, target }: Readonly<ActionOptions>): Promise<{ clone: LocalClone } | { reason: string }> {
  const prefix = `${owner.toLowerCase()}/`
  const clones = await git.listClones(target)
  const found = clones.find(item => item.problem === undefined && (item.slug === `${prefix}${name}`.toLowerCase() || (item.folderName === name && item.slug?.startsWith(prefix) === true)))
  return found === undefined ? { reason: `no clone of ${owner}/${name} that holds files to fix in ${target}` } : { clone: await git.readClone(found.path, { shouldFetch: false }) }
}

/**
 * Plan the fixes of a project, or of one rule of it, from scratch: the file checks run on the files as they are now, and what they would change is planned on them, files with uncommitted changes included, which are listed as merged
 * @param options - what to fix
 * @returns the plan, or the reason there is nothing to do
 */
export async function planOf(options: Readonly<FixOptions>): Promise<Plan | { reason: string }> {
  const found = await findClone(options)
  if ('reason' in found) return found
  const io = diskIo(found.clone.path)
  const repo = await getRepo(options.gh, `${options.owner}/${options.name}`).catch(() => undefined)
  const flags = await externalFlags(repo, { files: io })
  const { findings, plans } = await planAllFixes(options.rule === undefined ? options.rules.fileRules : options.rules.fileRules.filter(rule => rule.meta.id === options.rule), io, flags)
  const installs = [...new Set(findings.flatMap(finding => finding.installs))].toSorted()
  // a fix whose files are already written (a previous install failed) still has its dependencies to install
  const remote = await remoteOf(options, { io, plans, repo })
  if (plans.length === 0 && installs.length === 0 && remote === undefined) return { reason: `no file of ${options.owner}/${options.name} has a fix to apply` }
  const changed = changedPaths(found.clone.changedFiles)
  return { clone: found.clone, fixable: plans, flags, installs, io, merged: plans.filter(plan => changed.has(plan.file)).map(plan => plan.file), remote }
}

/**
 * Fingerprint a plan, so the fix can be refused when it is not the plan the user saw
 * @param plans - the files and their new content
 * @param installs - the dev dependencies to install
 * @param remote - what is set on GitHub
 * @returns a hash of the plan
 */
export function planFingerprint(plans: readonly FixPlan[], installs: readonly string[], remote?: RemoteFix) {
  return fingerprintOf([plans.map(plan => [plan.file, plan.before, plan.after]), installs, remote?.description ?? ''])
}
