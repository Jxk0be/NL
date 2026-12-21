/**
 * The rulebook's "Recent changes:" entries as the small JSON file the build serves at /rule-changes.json.
 * The Discord bot reads it from the deployed site and announces each new entry once (with a Captain
 * ping), so a rule change reaches Discord only when the page it links to is live.
 *
 * Only the change lines are published, never the rest of the file (owner notes in HTML comments stay
 * private). Each entry is the raw markdown of one bullet; the bot (`_shared/rule_changes.ts`) reads the
 * date and rule numbers the same way `parseRulebook()` does.
 */
export interface RuleChangesFeed {
  version: 1
  changes: string[]
}

const HEADING_RE = /^Recent changes:?\s*$/i
const BULLET_RE = /^\s*[-*+]\s+(.+)$/

/** The bullet lines under "Recent changes:", newest first, up to the first section heading. */
export function ruleChangeLines(markdown: string): string[] {
  const out: string[] = []
  let inList = false
  let current: string | null = null
  const flush = () => {
    if (current !== null) {
      const line = current.trim()
      if (line && !/^<!--[\s\S]*-->$/.test(line)) out.push(line)
    }
    current = null
  }
  for (const raw of markdown.split(/\r?\n/)) {
    if (/^#{1,6}\s/.test(raw)) {
      if (inList) break
      continue
    }
    if (!inList) {
      if (HEADING_RE.test(raw.trim())) inList = true
      continue
    }
    const bullet = BULLET_RE.exec(raw)
    if (bullet) {
      flush()
      current = bullet[1]!
    } else if (raw.trim() === '') {
      flush()
    } else if (current !== null && /^\s+\S/.test(raw)) {
      // A wrapped bullet continues on an indented line.
      current += ' ' + raw.trim()
    } else {
      flush()
    }
  }
  flush()
  return out
}

export function ruleChangesFeed(markdown: string): RuleChangesFeed {
  return { version: 1, changes: ruleChangeLines(markdown) }
}
