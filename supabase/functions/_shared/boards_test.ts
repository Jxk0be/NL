import { assert, assertEquals, assertNotEquals } from 'jsr:@std/assert@1'
import { boardHash, potwPost, standingsTable, subBoard, volunteerNotice } from './boards.ts'

const SITE = 'https://hsl.example'

Deno.test('standings table: aligned columns and a playoff line', () => {
  const table = standingsTable(
    [
      { rank: 1, tag: 'AAA', name: 'Alpha', wins: 3, losses: 0, mapsWon: 9, mapsLost: 2 },
      { rank: 2, tag: 'BBB', name: 'A very long team name here', wins: 1, losses: 2, mapsWon: 4, mapsLost: 7 },
      { rank: 3, tag: 'CCC', name: 'Gamma', wins: 0, losses: 3, mapsWon: 1, mapsLost: 9 },
    ],
    2,
  )
  const lines = table.split('\n').slice(1, -1)
  assertEquals(new Set(lines.map((l) => l.length)).size, 1) // every row the same width
  assert(lines[1]!.endsWith('+7'))
  assert(lines[3]!.startsWith('─')) // line after the 2nd team
})

Deno.test('sub board: buttons carry match and team, volunteers listed', () => {
  const msg = subBoard(
    {
      matchId: 'm1',
      teamId: 't1',
      teamName: 'Alpha',
      teamTag: 'AAA',
      opponentName: 'Beta',
      opponentTag: 'BBB',
      scheduledAt: '2027-01-07T02:00:00Z',
      needed: 1,
      volunteers: [{ userId: 'u', discordId: '5', name: 'glare' }],
      requests: [],
    },
    SITE,
  )
  // deno-lint-ignore no-explicit-any
  const ids = (msg.components![0] as any).components.map((b: { custom_id: string }) => b.custom_id)
  assertEquals(ids, ['subs:yes:m1:t1', 'subs:no:m1:t1'])
  assertEquals(msg.embeds![0]!.title, '[AAA] Alpha needs 1 emergency sub')
  assertEquals(msg.embeds![0]!.fields![0]!.value, '• **glare** <@5>')
  assertEquals(msg.allowed_mentions, { parse: [] })
})

const need = {
  matchId: 'm1',
  teamId: 't1',
  teamName: 'Alpha',
  teamTag: 'AAA',
  opponentName: 'Beta',
  opponentTag: 'BBB',
  scheduledAt: '2027-01-07T02:00:00Z',
  needed: 1,
  volunteers: [],
  requests: [],
}

Deno.test('sub board: an open spot pings the Free Agent role', () => {
  const msg = subBoard(need, SITE, '42')
  assertEquals(msg.content, '<@&42> **[AAA] Alpha** needs 1 emergency sub')
  assertEquals(msg.allowed_mentions, { parse: [], roles: ['42'] })
  assertEquals(msg.components!.length, 1)
})

Deno.test('sub board: a filled spot says who took it, drops the buttons and pings nobody', () => {
  const msg = subBoard(
    { ...need, needed: 0, requests: [{ userId: 'x', discordId: '9', name: 'Volt', state: 'accepted' as const }] },
    SITE,
    '42',
  )
  assertEquals(msg.content, '')
  assertEquals(msg.allowed_mentions, { parse: [] })
  assertEquals(msg.components, [])
  assertEquals(msg.embeds![0]!.title, '[AAA] Alpha found its emergency sub')
  const d = msg.embeds![0]!.description!
  assert(d.includes('**Volt** accepted as emergency sub (waiting for staff approval)'))
  assert(d.includes('**[AAA]** no longer needs an emergency sub for this match.'))
})

Deno.test('sub board: a filled spot still waiting on an answer says so', () => {
  const msg = subBoard({ ...need, needed: 0, requests: [{ userId: 'x', discordId: null, name: 'Volt', state: 'asked' as const }] }, SITE)
  const d = msg.embeds![0]!.description!
  assert(d.includes("**Volt** was asked and hasn't answered yet"))
  assert(d.includes("isn't looking for more subs while it waits"))
})

Deno.test('volunteer notice pings only the captains', () => {
  const n = volunteerNotice({ teamId: 't', matchId: 'm', opponentName: 'Beta' }, 'glare', ['1', '2'], SITE)
  assertEquals(n.allowed_mentions, { parse: [], users: ['1', '2'] })
})

Deno.test('player of the week pings the winner only, and nothing without players', () => {
  const p = (name: string, id: string | null) => ({ discordId: id, name, teamTag: 'AAA', maps: 6, kills: 120, deaths: 80, kd: 1.5 })
  const post = potwPost({ weekLabel: 'Week of Mon, Jan 4', players: [p('ace', '9'), p('two', '8')] }, SITE)!
  assertEquals(post.allowed_mentions, { parse: [], users: ['9'] })
  assertEquals(post.embeds![0]!.title, 'Player of the Week: [AAA] ace')
  assertEquals(post.embeds![0]!.description, 'Week of Mon, Jan 4: best K/D with at least 2 maps played.\n**1.50** K/D · 120 kills, 80 deaths · 6 maps')
  assert(!JSON.stringify(post).includes('score'))
  assertEquals(potwPost({ weekLabel: 'x', players: [] }, SITE), null)
})

Deno.test('board hash ignores the embed timestamp but not the content', async () => {
  const a = { embeds: [{ title: 'x', timestamp: '2027-01-01T00:00:00Z' }] }
  const b = { embeds: [{ title: 'x', timestamp: '2027-02-01T00:00:00Z' }] }
  const c = { embeds: [{ title: 'y', timestamp: '2027-01-01T00:00:00Z' }] }
  assertEquals(await boardHash(a), await boardHash(b))
  assertNotEquals(await boardHash(a), await boardHash(c))
})
