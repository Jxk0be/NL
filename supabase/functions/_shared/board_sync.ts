/**
 * Keeps the live board messages in step with the database. Called by discord-scheduler every run.
 *
 * Each family (subs, potw) computes the messages it wants, keyed
 * ("subs:<matchId>:<teamId>"), and reconcile() posts new ones, edits changed ones (content hash in
 * discord_boards) and deletes ones that are no longer wanted. A family whose channel isn't set in
 * Admin -> Discord is skipped and its old messages are left alone.
 */
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { deleteMessage, discordErrorCode, editMessage, sendMessage, UNKNOWN_CHANNEL, UNKNOWN_MESSAGE, type MessagePayload } from './discord.ts'
import {
  boardHash,
  potwPost,
  subBoard,
  subFilled,
  type SubNeed,
  type WeekPlayer,
} from './boards.ts'
import { loadFreeAgentRoleId, type ChannelSettings } from './match_data.ts'
import { addDays, dayLabel, mondayOf, zonedDate, zonedToUtc } from './time.ts'

const ACTIVE = ['signups', 'regular', 'playoffs']

export interface Desired {
  key: string
  channelId: string
  payload: MessagePayload
  /** Never deleted once posted (Player of the Week, filled #sub-board posts). */
  keep?: boolean
}

interface BoardRow {
  key: string
  channel_id: string
  message_id: string
  content_hash: string
  keep: boolean
}

const gone = (err: unknown) => {
  const code = discordErrorCode(err)
  return code === UNKNOWN_MESSAGE || code === UNKNOWN_CHANNEL
}

/** Post, edit or delete so the family's messages match `desired`. Returns how many changed. */
export async function reconcile(db: SupabaseClient, family: string, desired: Desired[], opts: { removeStale?: boolean } = {}): Promise<number> {
  const { data } = await db.from('discord_boards').select('key, channel_id, message_id, content_hash, keep').like('key', `${family}:%`)
  const existing = new Map(((data ?? []) as BoardRow[]).map((r) => [r.key, r]))
  let changed = 0

  for (const d of desired) {
    const hash = await boardHash(d.payload)
    const row = existing.get(d.key)
    existing.delete(d.key)
    if (row && row.channel_id === d.channelId && row.content_hash === hash) continue

    let messageId: string | null = null
    if (row && row.channel_id === d.channelId) {
      try {
        await editMessage(row.channel_id, row.message_id, d.payload)
        messageId = row.message_id
      } catch (err) {
        if (!gone(err)) throw err // deleted by hand: post it again below
      }
    } else if (row) {
      await deleteMessage(row.channel_id, row.message_id).catch(() => {}) // channel moved
    }
    if (!messageId) messageId = (await sendMessage(d.channelId, d.payload)).id

    await db.from('discord_boards').upsert({
      key: d.key,
      channel_id: d.channelId,
      message_id: messageId,
      content_hash: hash,
      keep: d.keep ?? false,
      updated_at: new Date().toISOString(),
    })
    changed++
  }

  if (opts.removeStale !== false) {
    for (const row of existing.values()) {
      if (row.keep) continue
      await deleteMessage(row.channel_id, row.message_id).catch((err) => {
        if (!gone(err)) throw err
      })
      await db.from('discord_boards').delete().eq('key', row.key)
      changed++
    }
  }
  return changed
}

// ---- Data ------------------------------------------------------------------------------
async function activeSeasons(db: SupabaseClient) {
  const { data } = await db.from('seasons').select('id, name, status, playoff_teams').in('status', ACTIVE)
  return (data ?? []) as { id: string; name: string; status: string; playoff_teams: number | null }[]
}

export async function loadSubNeeds(db: SupabaseClient): Promise<SubNeed[]> {
  const { data, error } = await db.rpc('sub_board')
  if (error) throw error
  // deno-lint-ignore no-explicit-any
  return ((data ?? []) as any[]).map((r) => ({
    matchId: r.match_id,
    teamId: r.team_id,
    teamName: r.team_name,
    teamTag: r.team_tag,
    opponentName: r.opponent_name,
    opponentTag: r.opponent_tag,
    scheduledAt: r.scheduled_at,
    needed: r.needed,
    // deno-lint-ignore no-explicit-any
    volunteers: ((r.volunteers ?? []) as any[]).map((v) => ({ userId: v.user_id, discordId: v.discord_id ?? null, name: v.name ?? 'Player' })),
    // deno-lint-ignore no-explicit-any
    requests: ((r.requests ?? []) as any[]).map((q) => ({ userId: q.user_id, discordId: q.discord_id ?? null, name: q.name ?? 'Player', state: q.state })),
  }))
}

/**
 * One post per team and match that's short. A filled post is kept for good (`keep`): it stays as
 * "X accepted as emergency sub" after the match instead of being deleted. An open one that's no
 * longer wanted (the match started, the team marked players back in) is deleted as before.
 */
async function subBoards(db: SupabaseClient, channelId: string, siteUrl: string): Promise<Desired[]> {
  const roleId = await loadFreeAgentRoleId(db)
  return (await loadSubNeeds(db)).map((n) => ({
    key: `subs:${n.matchId}:${n.teamId}`,
    channelId,
    payload: subBoard(n, siteUrl, roleId),
    keep: subFilled(n),
  }))
}

/**
 * Player of the Week for last week (Monday to Sunday, league time), posted once from Monday noon:
 * best K/D from caster stats with 2+ maps, ties by kills. Nothing is posted for a week without
 * confirmed caster stats. A sheet saved later redraws the post (the board hash changes).
 */
async function potwBoards(db: SupabaseClient, channelId: string, siteUrl: string, now: Date): Promise<Desired[]> {
  if (!(await activeSeasons(db)).some((s) => s.status !== 'signups')) return []
  const thisMonday = mondayOf(zonedDate(now))
  if (now < zonedToUtc(thisMonday, '12:00')) return []
  const lastMonday = addDays(thisMonday, -7)
  const { data, error } = await db.rpc('week_top_players', {
    p_from: zonedToUtc(lastMonday, '00:00').toISOString(),
    p_to: zonedToUtc(thisMonday, '00:00').toISOString(),
    p_limit: 3,
  })
  if (error) throw error
  // deno-lint-ignore no-explicit-any
  const players: WeekPlayer[] = ((data ?? []) as any[]).map((r) => ({
    discordId: r.discord_id ?? null,
    name: r.name,
    teamTag: r.team_tag ?? null,
    maps: r.maps,
    kills: r.kills,
    deaths: r.deaths,
    kd: Number(r.kd),
  }))
  const payload = potwPost({ weekLabel: `Week of ${dayLabel(lastMonday)}`, players }, siteUrl)
  return payload ? [{ key: `potw:${lastMonday}`, channelId, payload, keep: true }] : []
}

/** Runs every board family whose channel is set. Errors in one family don't stop the others. */
export async function syncBoards(
  db: SupabaseClient,
  channels: ChannelSettings,
  siteUrl: string,
  now: Date,
  onError: (family: string, err: unknown) => Promise<void>,
): Promise<Record<string, number>> {
  const families: [string, string | null, () => Promise<Desired[]>, { removeStale?: boolean }?][] = [
    ['subs', channels.subs, () => subBoards(db, channels.subs!, siteUrl)],
    // Only ever adds: an old week's post is never touched again.
    ['potw', channels.potw, () => potwBoards(db, channels.potw!, siteUrl, now), { removeStale: false }],
  ]
  const stats: Record<string, number> = {}
  for (const [family, channelId, build, opts] of families) {
    if (!channelId) continue
    try {
      const n = await reconcile(db, family, await build(), opts)
      if (n) stats[`board_${family}`] = n
    } catch (err) {
      await onError(`board_${family}`, err)
    }
  }
  return stats
}
