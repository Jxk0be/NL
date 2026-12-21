/**
 * Rule updates: reads the deployed site's /rule-changes.json each scheduler pass and posts new entries
 * in #announcements with a Captain ping (rule_changes.ts has the rules and the message). Claimed in
 * rule_change_posts before sending, released if Discord refuses, so nothing posts twice.
 *
 * Why the deployed site: the rulebook is bundled into the site at build time, so the feed changes the
 * moment the new Rules page is live, and the links in the post always open the rule as it now reads.
 */
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { sendMessage } from './discord.ts'
import { changeSummary, parseFeed, planChanges, ruleChangeMessage, type RuleChange } from './rule_changes.ts'

export async function loadCaptainRoleId(db: SupabaseClient): Promise<string | null> {
  const { data } = await db.from('app_settings').select('value').eq('key', 'discord').maybeSingle()
  // deno-lint-ignore no-explicit-any
  return ((data?.value as any)?.roles?.captain as string | undefined) ?? null
}

/** The site's feed, or null when the site can't be read right now (not deployed, down, an old build). */
export async function fetchRuleChanges(siteUrl: string, fetcher: typeof fetch = fetch): Promise<RuleChange[] | null> {
  // A local dev URL isn't reachable from Supabase; nothing to read.
  if (!/^https:\/\//.test(siteUrl)) return null
  try {
    const res = await fetcher(`${siteUrl}/rule-changes.json?t=${Date.now()}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return null
    const body = await res.json().catch(() => null)
    // A build without the feed answers with the SPA's index.html.
    return body ? parseFeed(body) : null
  } catch (err) {
    console.warn('rule changes: site not readable', err)
    return null
  }
}

export async function runRuleChanges(db: SupabaseClient, channelId: string | null, siteUrl: string, now = new Date()): Promise<number> {
  if (!channelId) return 0
  const changes = await fetchRuleChanges(siteUrl)
  if (!changes?.length) return 0

  const posts = () => db.from('rule_change_posts')
  const [{ data: rows, error }, { count, error: countError }] = await Promise.all([
    posts().select('key').in('key', changes.map((c) => c.key)),
    posts().select('key', { count: 'exact', head: true }),
  ])
  if (error) throw error
  if (countError) throw countError
  const known = new Set((rows ?? []).map((r) => r.key as string))
  const plan = planChanges(changes, known, (count ?? 0) === 0, now)

  if (plan.baseline.length) {
    const { error: e } = await posts().upsert(
      plan.baseline.map((c) => ({ key: c.key, change_date: c.date, summary: changeSummary(c), baseline: true })),
      { onConflict: 'key', ignoreDuplicates: true },
    )
    if (e) throw e
  }
  if (!plan.post.length) return 0

  // Claim; another run may have claimed some first.
  const { data: claimed, error: claimError } = await posts()
    .upsert(
      plan.post.map((c) => ({ key: c.key, change_date: c.date, summary: changeSummary(c), discord_channel_id: channelId })),
      { onConflict: 'key', ignoreDuplicates: true },
    )
    .select('key')
  if (claimError) throw claimError
  const mine = new Set((claimed ?? []).map((r) => r.key as string))
  const due = plan.post.filter((c) => mine.has(c.key))
  if (!due.length) return 0

  let messageId: string
  try {
    messageId = (await sendMessage(channelId, ruleChangeMessage(due, siteUrl, await loadCaptainRoleId(db), now))).id
  } catch (err) {
    await posts().delete().in('key', due.map((c) => c.key))
    throw err
  }
  await posts().update({ discord_message_id: messageId }).in('key', due.map((c) => c.key))
  return due.length
}
