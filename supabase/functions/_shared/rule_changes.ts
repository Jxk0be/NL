/**
 * Rule updates (owner, Dec 21, 2026): each new "Recent changes" entry in rules/rulebook.md is posted
 * once in #announcements with links to the rules it names, pinging the Captain role. Pure: parsing the
 * site's /rule-changes.json lines, claim keys, which entries to post, and the message.
 * I/O is in rule_changes_flow.ts.
 *
 * Entries look like `**Dec 3, 2026** What changed (4.2, 6.1–6.7)`, as on the Rules page; keep CHANGE_RE
 * and RULE_REF_RE in step with apps/web/src/lib/rulebook.ts.
 */
import type { MessagePayload } from './discord.ts'
import { halEmbed } from './embeds.ts'

const CHANGE_RE = /^\*\*(.+?)\*\*\s*[·:—-]?\s*([\s\S]*)$/
/** A bare rule number like 3.13 (not part of a longer number, link or anchor). */
const RULE_REF_RE = /(?<![\w.#/[])(\d{1,2}\.\d{1,2})(?!\w|\.\d|\])/g

export interface RuleChange {
  /** The bold date as written ("Dec 3, 2026"), or null. */
  date: string | null
  /** The entry's text after the date (markdown as written). */
  text: string
  /** Rule numbers it mentions, in order, without repeats. */
  rules: string[]
  key: string
}

/** Short stable hash (FNV-1a) for entries with no rule numbers. */
function hash(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

/**
 * The claim key. By date and rule numbers, so fixing a typo in the text doesn't post it again; an entry
 * with no rule numbers is keyed by its text.
 */
export function changeKey(date: string | null, text: string, rules: string[]): string {
  const d = (date ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
  if (rules.length) return `rules:${d}:${[...rules].sort().join(',')}`.slice(0, 300)
  return `text:${d}:${hash(text.trim().toLowerCase().replace(/\s+/g, ' '))}`
}

export function parseChange(line: string): RuleChange {
  const m = CHANGE_RE.exec(line.trim())
  const date = m ? m[1]!.trim() : null
  const text = (m ? m[2]! : line).trim()
  const rules = [...new Set([...text.matchAll(RULE_REF_RE)].map((r) => r[1]!))]
  return { date, text, rules, key: changeKey(date, text, rules) }
}

/** The feed served by the site (apps/web/src/lib/ruleChangesFeed.ts). Throws on anything else. */
export function parseFeed(body: unknown): RuleChange[] {
  // deno-lint-ignore no-explicit-any
  const b = body as any
  if (!b || b.version !== 1 || !Array.isArray(b.changes)) throw new Error('Not a rule changes feed')
  const out: RuleChange[] = []
  const seen = new Set<string>()
  for (const line of b.changes) {
    if (typeof line !== 'string' || !line.trim()) continue
    const c = parseChange(line)
    if (seen.has(c.key)) continue
    seen.add(c.key)
    out.push(c)
  }
  return out
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** "Dec 3, 2026" / "December 3, 2026" as noon UTC that day, or null. */
export function changeDate(date: string | null): Date | null {
  const m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec((date ?? '').trim())
  if (!m) return null
  const month = MONTHS.indexOf(m[1]!.slice(0, 3).toLowerCase())
  if (month < 0) return null
  return new Date(Date.UTC(Number(m[3]), month, Number(m[2]), 12))
}

/** Entries older than this are recorded without posting (a rulebook restored from an old copy). */
export const MAX_AGE_DAYS = 14
/** At most this many entries in one post; the rest go in the next pass. */
export const MAX_PER_POST = 8

export interface ChangePlan {
  /** Record without posting: already there when this started, or too old. */
  baseline: RuleChange[]
  /** Post now, oldest first. */
  post: RuleChange[]
}

/**
 * What to do with the feed. `known` = keys already claimed; `firstRun` = nothing was ever claimed, so
 * everything in the rulebook today is old news. Entries with no readable date are posted (the owner
 * wrote them), unless it's the first run.
 */
export function planChanges(changes: RuleChange[], known: Set<string>, firstRun: boolean, now = new Date()): ChangePlan {
  const fresh = changes.filter((c) => !known.has(c.key))
  if (firstRun) return { baseline: fresh, post: [] }
  const cutoff = now.getTime() - MAX_AGE_DAYS * 86_400_000
  const baseline: RuleChange[] = []
  const post: RuleChange[] = []
  for (const c of fresh) {
    const d = changeDate(c.date)
    if (d && d.getTime() < cutoff) baseline.push(c)
    else post.push(c)
  }
  // The file is newest first; announce oldest first.
  post.reverse()
  return { baseline, post: post.slice(0, MAX_PER_POST) }
}

/** Mentions defused, so an entry can never ping anyone. */
function defuse(s: string): string {
  return s.replace(/@/g, '@\u200b')
}

/** The entry's text with each rule number linked to the Rules page. */
export function linkedText(c: RuleChange, siteUrl: string): string {
  return defuse(c.text).replace(RULE_REF_RE, (n) => `[${n}](${siteUrl}/rules#${n})`)
}

export function ruleLink(rule: string | null, siteUrl: string): string {
  return rule ? `${siteUrl}/rules#${rule}` : `${siteUrl}/rules`
}

/** Summary stored with the claim (plain, short). */
export function changeSummary(c: RuleChange): string {
  return `${c.date ? c.date + ' ' : ''}${c.text}`.slice(0, 1000)
}

/** One post for every entry due, pinging the Captain role (only that role) when it exists. */
export function ruleChangeMessage(changes: RuleChange[], siteUrl: string, captainRoleId: string | null, now = new Date()): MessagePayload {
  const first = changes.find((c) => c.rules.length)?.rules[0] ?? null
  const lines = changes.map((c) => {
    const body = linkedText(c, siteUrl)
    const clipped = body.length > 700 ? body.slice(0, 697).trimEnd() + '…' : body
    const where = c.rules.length ? `\n${c.rules.map((r) => `[Rule ${r}](${ruleLink(r, siteUrl)})`).join(' · ')}` : ''
    return `${c.date ? `**${defuse(c.date)}** ` : ''}${clipped}${where}`
  })
  const many = changes.length > 1
  const lead = `${many ? 'The rulebook has been updated' : 'A rule has been updated'}: <${ruleLink(first, siteUrl)}>`
  return {
    content: captainRoleId ? `<@&${captainRoleId}> ${lead}` : lead,
    embeds: [
      halEmbed(
        {
          title: many ? 'Rule updates' : 'Rule update',
          url: ruleLink(first, siteUrl),
          description: `${lines.join('\n\n')}\n\nCaptains, please pass this on to your team. [Read the full rulebook](${siteUrl}/rules)`.slice(0, 4000),
        },
        now,
      ),
    ],
    allowed_mentions: captainRoleId ? { roles: [captainRoleId] } : { parse: [] },
  }
}
