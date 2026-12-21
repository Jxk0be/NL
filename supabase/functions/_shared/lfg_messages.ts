/** #lfg-free-agents post and modal. Pure builders, tested in lfg_messages_test.ts. */
import type { MessagePayload } from './discord.ts'
import { halEmbed } from './embeds.ts'

export interface LfgPost {
  userId: string
  discordId: string
  activisionId: string | null
  discordUsername: string | null
  platform: string | null
  role: string | null
  availability: string | null
  note: string | null
  /** The division their rank belongs in (only while the active season has 2+ divisions). */
  division?: string | null
}

const PLATFORM: Record<string, string> = { playstation: 'PlayStation', xbox: 'Xbox', pc: 'PC' }

export function lfgPostMessage(p: LfgPost, siteUrl: string): MessagePayload {
  const fields = [
    { name: 'Platform', value: PLATFORM[p.platform ?? ''] ?? 'Not set', inline: true },
    { name: 'Role', value: p.role ?? 'Any', inline: true },
  ]
  if (p.division) fields.push({ name: 'Division', value: p.division, inline: true })
  if (p.availability) fields.push({ name: 'Availability', value: p.availability, inline: false })
  return {
    // Mention without pinging, so captains can click through to the player. A mention that doesn't
    // ping arrives without the user's name, so Discord shows "@unknown-user" to anyone whose app
    // hasn't loaded that member yet: the plain name in front keeps it readable for everyone.
    content: `**${p.discordUsername ?? p.activisionId ?? 'A player'}** (<@${p.discordId}>) is looking for a team`,
    allowed_mentions: { parse: [] },
    embeds: [
      halEmbed({
        title: p.activisionId ?? p.discordUsername ?? 'Free agent',
        url: `${siteUrl}/players/${p.userId}`,
        description: p.note ?? undefined,
        fields,
      }),
    ],
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: 1, label: 'Invite to team', custom_id: `lfg:invite:${p.userId}` },
          { type: 2, style: 5, label: 'Profile', url: `${siteUrl}/players/${p.userId}` },
        ],
      },
    ],
  }
}

/** Roles in the modal's dropdown, as on the site's free agent form (`any` saves no role). */
export const LFG_ROLES = [
  { value: 'any', label: 'Any role' },
  { value: 'AR', label: 'AR' },
  { value: 'SMG', label: 'SMG' },
  { value: 'Flex', label: 'Flex (AR or SMG)' },
] as const

/**
 * The /lfg post modal (Discord allows 5 fields; RL uses 3), prefilled when editing. Each field is a
 * Label component (type 18) so the role can be a dropdown (string select, type 3) like the site's.
 */
export function lfgModal(existing: { role: string | null; availability: string | null; note: string | null } | null) {
  const input = (custom_id: string, label: string, style: 1 | 2, max: number, value: string | null, placeholder: string) => ({
    type: 18,
    label,
    component: {
      type: 4,
      custom_id,
      style,
      required: false,
      max_length: max,
      placeholder,
      ...(value ? { value } : {}),
    },
  })
  const role = LFG_ROLES.some((r) => r.value === existing?.role) ? existing!.role! : 'any'
  return {
    custom_id: 'lfg:post',
    title: existing ? 'Edit your free agent post' : 'Post as a free agent',
    components: [
      {
        type: 18,
        label: 'Preferred role',
        component: {
          type: 3,
          custom_id: 'role',
          required: false,
          min_values: 0,
          max_values: 1,
          placeholder: 'Any role',
          options: LFG_ROLES.map((r) => ({ ...r, default: r.value === role })),
        },
      },
      input('availability', 'Availability', 1, 280, existing?.availability ?? null, 'Weeknights after 8 PM ET'),
      input('note', 'About you', 2, 1000, existing?.note ?? null, 'Experience, comms, what you want in a team'),
    ],
  }
}

type SubmittedField = { custom_id?: string; value?: string; values?: string[] }

/**
 * Values from a modal submit: { custom_id: value }. Reads Label components ({ component }) and the
 * older action rows ({ components: [...] }); a select gives its first value, `any` or none = ''.
 */
export function modalValues(components: unknown[] | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  const read = (c: SubmittedField) => {
    if (!c.custom_id) return
    const v = c.values ? (c.values[0] ?? '') : (c.value ?? '')
    out[c.custom_id] = c.values && v === 'any' ? '' : v
  }
  for (const row of (components ?? []) as { component?: SubmittedField; components?: SubmittedField[] }[]) {
    if (row.component) read(row.component)
    for (const c of row.components ?? []) read(c)
  }
  return out
}

export function inviteDm(captain: string, team: string, siteUrl: string): MessagePayload {
  return {
    allowed_mentions: { parse: [] },
    embeds: [
      halEmbed({
        title: `${team} invited you to join`,
        url: `${siteUrl}/profile`,
        description: `**${captain}** invited you to **${team}** in Rift League.\n[Accept or decline on your profile](${siteUrl}/profile). Invites expire after a few days.`,
      }),
    ],
  }
}
