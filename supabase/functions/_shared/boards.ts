/**
 * Live board messages the scheduler keeps up to date: #sub-board and the weekly
 * #player-of-the-week post, plus the standings table /standings draws. Pure builders (no I/O),
 * tested in boards_test.ts. board_sync.ts loads the data and edits the messages only when the
 * content changes. (#team-rosters, #standings and #match-schedule were removed on Dec 21, 2026:
 * /team and /standings answer those.)
 *
 * Boards ping only the Free Agent role (a new #sub-board post) and the Player of the Week winner.
 */
import type { MessagePayload } from './discord.ts'
import { halEmbed } from './embeds.ts'
import { discordTime } from './match_messages.ts'

const NO_PINGS = { parse: [] as ('roles' | 'users' | 'everyone')[] }

// ---- Standings table (/standings) -------------------------------------------------------------------
export interface StandingRow {
  rank: number
  tag: string
  name: string
  wins: number
  losses: number
  mapsWon: number
  mapsLost: number
}

const pad = (s: string | number, n: number, right = false) => {
  const str = String(s)
  const cut = str.length > n ? str.slice(0, n) : str
  return right ? cut.padStart(n) : cut.padEnd(n)
}
const signed = (n: number) => (n > 0 ? `+${n}` : String(n))

/** A monospace table (fits a phone): rank, tag, team, W-L, maps, map diff. */
export function standingsTable(rows: StandingRow[], playoffLine: number | null): string {
  const head = `${pad('#', 2, true)} ${pad('TAG', 5)} ${pad('TEAM', 14)} ${pad('W-L', 5)} ${pad('MAPS', 5)} ${pad('+/-', 4, true)}`
  const lines = [head]
  rows.forEach((r, i) => {
    lines.push(
      `${pad(r.rank, 2, true)} ${pad(r.tag, 5)} ${pad(r.name, 14)} ${pad(`${r.wins}-${r.losses}`, 5)} ${pad(`${r.mapsWon}-${r.mapsLost}`, 5)} ${pad(signed(r.mapsWon - r.mapsLost), 4, true)}`,
    )
    if (playoffLine && i === playoffLine - 1 && i < rows.length - 1) lines.push('─'.repeat(head.length))
  })
  return '```\n' + lines.join('\n') + '\n```'
}

// ---- #sub-board -------------------------------------------------------------------
export interface SubNeed {
  matchId: string
  teamId: string
  teamName: string
  teamTag: string
  opponentName: string
  opponentTag: string
  scheduledAt: string
  /** Spots still open (0 or less = filled). */
  needed: number
  volunteers: { userId: string; discordId: string | null; name: string }[]
  /** Live emergency sub requests for this match: asked (no answer yet), accepted (waiting for staff) or approved. */
  requests: { userId: string; discordId: string | null; name: string; state: 'asked' | 'accepted' | 'approved' }[]
}

/** A sub post is filled once no spot is open; it then stays in the channel as a record. */
export const subFilled = (n: Pick<SubNeed, 'needed'>) => n.needed <= 0

function requestLine(r: SubNeed['requests'][number]): string {
  if (r.state === 'approved') return `✅ **${r.name}** accepted as emergency sub (approved by staff)`
  if (r.state === 'accepted') return `✅ **${r.name}** accepted as emergency sub (waiting for staff approval)`
  return `⏳ **${r.name}** was asked and hasn't answered yet`
}

export const subButtons = (matchId: string, teamId: string) => ({
  type: 1,
  components: [
    { type: 2, style: 3, label: "I'm available", custom_id: `subs:yes:${matchId}:${teamId}` },
    { type: 2, style: 2, label: 'Withdraw', custom_id: `subs:no:${matchId}:${teamId}` },
  ],
})

/**
 * The #sub-board post for one team and match. While a spot is open it pings the Free Agent role
 * (Discord only pings on the first post, never on edits) and has the volunteer buttons. Once filled,
 * the same message says who took the spot and that the team no longer needs a sub, with no buttons.
 */
export function subBoard(n: SubNeed, siteUrl: string, freeAgentRoleId: string | null = null): MessagePayload {
  const when = `vs **[${n.opponentTag}]** ${n.opponentName} · ${discordTime(n.scheduledAt, 'f')} (${discordTime(n.scheduledAt, 'R')})`
  if (subFilled(n)) {
    const waiting = n.requests.some((r) => r.state === 'asked')
    const count = n.requests.length
    return {
      content: '',
      allowed_mentions: NO_PINGS,
      embeds: [
        halEmbed({
          title: `[${n.teamTag}] ${n.teamName} found ${count === 1 ? 'its emergency sub' : 'its emergency subs'}`,
          url: `${siteUrl}/matches/${n.matchId}`,
          description: [
            when,
            '',
            ...n.requests.map(requestLine),
            '',
            waiting
              ? `**[${n.teamTag}]** isn't looking for more subs while it waits for an answer.`
              : `**[${n.teamTag}]** no longer needs an emergency sub for this match.`,
          ].join('\n'),
        }),
      ],
      components: [],
    }
  }
  const who = n.volunteers.length
    ? n.volunteers.map((v) => `• **${v.name}**${v.discordId ? ` <@${v.discordId}>` : ''}`).join('\n')
    : 'Nobody yet.'
  const fields = [{ name: `Available (${n.volunteers.length})`, value: who.slice(0, 1024) }]
  if (n.requests.length) fields.push({ name: 'Already found', value: n.requests.map(requestLine).join('\n').slice(0, 1024) })
  const need = `needs ${n.needed} emergency sub${n.needed === 1 ? '' : 's'}`
  return {
    content: freeAgentRoleId ? `<@&${freeAgentRoleId}> **[${n.teamTag}] ${n.teamName}** ${need}` : '',
    allowed_mentions: freeAgentRoleId ? { parse: [], roles: [freeAgentRoleId] } : NO_PINGS,
    embeds: [
      halEmbed({
        title: `[${n.teamTag}] ${n.teamName} ${need}`,
        url: `${siteUrl}/matches/${n.matchId}`,
        description: [
          when,
          '',
          "Not on a team this season? Press **I'm available**. The captain picks from the list on the match page, you accept in your DMs, then an admin approves (rule 4.3).",
        ].join('\n'),
        fields,
      }),
    ],
    components: [subButtons(n.matchId, n.teamId)],
  }
}

/** Posted in the team channel when someone volunteers (pings the captains only). */
export function volunteerNotice(n: { teamId: string; matchId: string; opponentName: string }, volunteer: string, captainIds: string[], siteUrl: string): MessagePayload {
  return {
    content: captainIds.map((id) => `<@${id}>`).join(' ') || undefined,
    allowed_mentions: { parse: [], users: captainIds },
    embeds: [
      halEmbed({
        title: `${volunteer} is available to sub`,
        url: `${siteUrl}/matches/${n.matchId}`,
        description: `They pressed **I'm available** on #sub-board for your match vs **${n.opponentName}**. [Request them on the match page](${siteUrl}/matches/${n.matchId}).`,
      }),
    ],
  }
}

// ---- #player-of-the-week ------------------------------------------------------------
export interface WeekPlayer {
  discordId: string | null
  name: string
  teamTag: string | null
  maps: number
  kills: number
  deaths: number
  kd: number
}

/** "**1.50** K/D · 120 kills, 80 deaths · 6 maps" (caster stats; ranked by K/D, then kills). */
const statLine = (p: WeekPlayer) => `**${p.kd.toFixed(2)}** K/D · ${p.kills} kills, ${p.deaths} deaths · ${p.maps} maps`

export function potwPost(d: { weekLabel: string; players: WeekPlayer[] }, siteUrl: string): MessagePayload | null {
  const [winner, ...rest] = d.players
  if (!winner) return null
  const tag = (p: WeekPlayer) => (p.teamTag ? `[${p.teamTag}] ` : '')
  return {
    content: winner.discordId ? `Congrats <@${winner.discordId}>!` : undefined,
    allowed_mentions: { parse: [], users: winner.discordId ? [winner.discordId] : [] },
    embeds: [
      halEmbed({
        title: `Player of the Week: ${tag(winner)}${winner.name}`,
        url: `${siteUrl}/leaderboard`,
        description: `${d.weekLabel}: best K/D with at least 2 maps played.\n${statLine(winner)}`,
        fields: rest.length
          ? [{ name: 'Honorable mentions', value: rest.map((p, i) => `${i + 2}. ${tag(p)}**${p.name}** · ${statLine(p)}`).join('\n') }]
          : undefined,
      }),
    ],
  }
}

// ---- Change detection -----------------------------------------------------------------
/** Stable hash of what the message shows (timestamps ignored, so an unchanged board is never re-sent). */
export async function boardHash(payload: MessagePayload): Promise<string> {
  const stable = JSON.stringify(payload, (k, v) => (k === 'timestamp' ? undefined : v))
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(stable))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}
