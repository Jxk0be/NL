import { supabase } from '@/lib/supabase'
import { playerName } from '@/lib/players'

/** A signed-in account, for Staff pickers (division placements, giving achievements). */
export interface AccountOption {
  id: string
  name: string
  activisionId: string | null
  teamTag: string | null
}

/** Accounts whose Discord name or Activision ID contains the text (2+ characters), with their current team tag. */
export async function searchAccounts(q: string): Promise<AccountOption[]> {
  const term = q.trim().replace(/[%_,()\\]/g, '')
  if (term.length < 2) return []
  const { data } = await supabase
    .from('profiles')
    .select('id, discord_username, activision_id, members:team_members(left_at, is_emergency, team:teams(tag))')
    .or(`discord_username.ilike.%${term}%,activision_id.ilike.%${term}%`)
    .order('discord_username')
    .limit(20)
  return (data ?? []).map((p) => ({
    id: p.id,
    name: playerName({ discordUsername: p.discord_username, activisionId: p.activision_id }),
    activisionId: p.activision_id,
    teamTag: p.members.find((m) => !m.left_at && !m.is_emergency)?.team?.tag ?? null,
  }))
}
