import type { Severity } from '../../../shared/scan-event.ts'
import type { Context } from '../../engine/context.ts'
import { defineRule } from '../../engine/define-rule.ts'
import { scriptsMatching } from '../../engine/package-json.ts'

/** A condition on the project, the rule is skipped when it returns false */
type When = (context: Readonly<Context>) => boolean

/** Same as When, but can look at the disk */
type AsyncWhen = (context: Readonly<Context>) => Promise<boolean> | boolean

/** The options shared by the script rule factories */
interface ScriptRuleOptions {
  id: string
  /** The full message, can use {{name}} for the script name */
  message: string
  severity: Severity
  /** Only check when it returns true */
  when?: When
}

/**
 * Replace npm run by pnpm, and drop the -- before flags that pnpm does not need
 * @param script - the script command
 * @returns the script using pnpm
 */
export function toPnpm(script: string) {
  return script.replaceAll('npm run', 'pnpm').replaceAll(/pnpm (?<task>[\w:]+) -- -/gu, 'pnpm $<task> -')
}

/**
 * Tell if the project uses ESLint
 * @param context - the project context
 * @param context.flags - the project flags
 * @returns true when it does
 */
export const isUsingEslint: When = ({ flags }) => flags.isUsingEslint === true

/**
 * Tell if the project uses Bun
 * @param context - the project context
 * @param context.flags - the project flags
 * @returns true when it does
 */
export const isUsingBun: When = ({ flags }) => flags.isUsingBun === true

/**
 * A rule that requires a script, by name
 * @param options - the options
 * @param options.id - the check id
 * @param options.message - the message
 * @param options.fix - get the command to add when fixing, the rule is not fixable when left out
 * @param options.name - the script name
 * @param options.severity - the severity
 * @param options.when - only check when it returns true
 * @returns the rule
 */
export function requireScript({ fix, id, message, name, severity, when = () => true }: Readonly<ScriptRuleOptions & { fix?: (context: Readonly<Context>) => string | undefined; name: string }>) {
  return defineRule({
    appliesTo: context => context.pkg !== undefined && when(context),
    check(context) {
      if (context.pkg?.scripts?.[name] !== undefined) return
      const command = fix?.(context)
      context.report(command === undefined ? { data: { name }, messageId: 'missing' } : { data: { name }, fix: fixer => fixer.json('package.json').set(['scripts', name], command), messageId: 'missing' })
    },
    meta: { fixable: fix !== undefined, id, messages: { missing: message }, severity },
  })
}

/**
 * A rule that reports a script, by name
 * @param options - the options
 * @param options.id - the check id
 * @param options.message - the message
 * @param options.name - the script name
 * @param options.severity - the severity
 * @returns the rule
 */
export function forbidScript({ id, message, name, severity }: Readonly<ScriptRuleOptions & { name: string }>) {
  return defineRule({
    check({ pkg, report }) {
      if (pkg?.scripts?.[name] !== undefined) report({ data: { name }, messageId: 'found' })
    },
    meta: { id, messages: { found: message }, severity },
  })
}

/**
 * A rule that requires at least one script whose command matches a pattern
 * @param options - the options
 * @param options.id - the check id
 * @param options.message - the message
 * @param options.pattern - the pattern, without the `g` flag
 * @param options.severity - the severity
 * @param options.skipNamed - skip the scripts whose name matches this pattern
 * @param options.when - only check when it returns true
 * @returns the rule
 */
export function requireCommand({ id, message, pattern, severity, when }: Readonly<Omit<ScriptRuleOptions, 'when'> & { pattern: RegExp; when: AsyncWhen }>) {
  return defineRule({
    appliesTo: async context => context.pkg !== undefined && (await when(context)),
    check({ pkg, report }) {
      if (scriptsMatching(pkg, pattern).length === 0) report({ messageId: 'missing' })
    },
    meta: { id, messages: { missing: message }, severity },
  })
}

/**
 * A rule that reports every script whose command matches a pattern
 * @param options - the options
 * @param options.id - the check id
 * @param options.message - the message, {{name}} is the script name
 * @param options.names - only look at these scripts, every script when omitted
 * @param options.pattern - the pattern, without the `g` flag
 * @param options.severity - the severity
 * @param options.skipNamed - skip the scripts whose name matches this pattern
 * @param options.when - only check when it returns true
 * @returns the rule
 */
export function forbidCommand({ id, message, names, pattern, severity, skipNamed, when = () => true }: Readonly<ScriptRuleOptions & { names?: string[]; pattern: RegExp; skipNamed?: RegExp }>) {
  return defineRule({
    appliesTo: when,
    check({ pkg, report }) {
      const found = scriptsMatching(pkg, pattern)
        .filter(([name]) => names === undefined || names.includes(name))
        .filter(([name]) => skipNamed === undefined || !skipNamed.test(name))
      for (const [name] of found) report({ data: { name }, messageId: 'found' })
    },
    meta: { id, messages: { found: message }, severity },
  })
}
