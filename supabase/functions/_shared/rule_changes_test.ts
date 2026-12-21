import { assert, assertEquals, assertNotEquals, assertStringIncludes, assertThrows } from 'jsr:@std/assert@1'
import { changeDate, MAX_PER_POST, parseChange, parseFeed, planChanges, ruleChangeMessage } from './rule_changes.ts'
import { fetchRuleChanges } from './rule_changes_flow.ts'

const SITE = 'https://rl.example'
const NOW = new Date('2026-12-21T18:00:00Z')

Deno.test('parseChange reads the date and rule numbers like the Rules page', () => {
  const c = parseChange('**Dec 21, 2026** Reschedules up to 8 hours before (6.4, 6.5); see 6.1–6.7 and 6.4 again.')
  assertEquals(c.date, 'Dec 21, 2026')
  assertEquals(c.text, 'Reschedules up to 8 hours before (6.4, 6.5); see 6.1–6.7 and 6.4 again.')
  assertEquals(c.rules, ['6.4', '6.5', '6.1', '6.7'])
  assertEquals(c.key, 'rules:dec 21, 2026:6.1,6.4,6.5,6.7')
  // Not part of a longer number or a link.
  assertEquals(parseChange('**Dec 1, 2026** Version 1.2.3 and [4.2](/rules#4.2)').rules, [])
})

Deno.test('a typo fix keeps the key; no rule numbers keys by text', () => {
  const a = parseChange('**Dec 3, 2026** Rule 4.2 is new.')
  const b = parseChange('**Dec 3, 2026** Rule 4.2 is  brand new.')
  assertEquals(a.key, b.key)
  const c = parseChange('**Dec 3, 2026** Rulebook adopted.')
  const d = parseChange('**Dec 3, 2026** Rulebook  ADOPTED.')
  assert(c.key.startsWith('text:dec 3, 2026:'))
  assertEquals(c.key, d.key)
  assertNotEquals(c.key, parseChange('**Dec 3, 2026** Something else.').key)
})

Deno.test('parseFeed accepts only the feed and drops repeats', () => {
  assertThrows(() => parseFeed({ changes: [] }))
  assertThrows(() => parseFeed('<html>'))
  const list = parseFeed({ version: 1, changes: ['**Dec 3, 2026** 4.2', '**Dec 3, 2026** 4.2 again', '', 5] })
  assertEquals(list.length, 1)
})

Deno.test('changeDate reads short and long month names', () => {
  assertEquals(changeDate('Dec 3, 2026')?.toISOString(), '2026-12-03T12:00:00.000Z')
  assertEquals(changeDate('December 3, 2026')?.toISOString(), '2026-12-03T12:00:00.000Z')
  assertEquals(changeDate('soon'), null)
  assertEquals(changeDate(null), null)
})

Deno.test('first run records everything without posting; later only new entries post, oldest first', () => {
  const feed = parseFeed({ version: 1, changes: ['**Dec 21, 2026** New (4.2)', '**Dec 20, 2026** Also new (3.1)', '**Dec 1, 2026** Old (1.1)'] })
  const first = planChanges(feed, new Set(), true, NOW)
  assertEquals(first.post, [])
  assertEquals(first.baseline.length, 3)

  const known = new Set([feed[2]!.key])
  const later = planChanges(feed, known, false, NOW)
  assertEquals(later.post.map((c) => c.rules[0]), ['3.1', '4.2'])
  assertEquals(later.baseline, [])

  // Too old to announce: recorded only.
  const old = planChanges(feed, new Set(), false, NOW)
  assertEquals(old.baseline.map((c) => c.rules[0]), ['1.1'])
  assertEquals(planChanges(feed, new Set(feed.map((c) => c.key)), false, NOW).post, [])
})

Deno.test('at most MAX_PER_POST entries per post', () => {
  const feed = parseFeed({ version: 1, changes: Array.from({ length: 12 }, (_, i) => `**Dec 21, 2026** Change ${i + 1}.${i + 1}`) })
  assertEquals(planChanges(feed, new Set(['x']), false, NOW).post.length, MAX_PER_POST)
})

Deno.test('the message links each rule and pings only the Captain role', () => {
  const c = parseChange('**Dec 21, 2026** Reschedules up to 8 hours before (6.4, 6.5). @everyone')
  const msg = ruleChangeMessage([c], SITE, '123', NOW)
  assertEquals(msg.allowed_mentions, { roles: ['123'] })
  assertStringIncludes(msg.content!, '<@&123>')
  assertStringIncludes(msg.content!, `<${SITE}/rules#6.4>`)
  const embed = msg.embeds![0]!
  assertEquals(embed.title, 'Rule update')
  assertEquals(embed.url, `${SITE}/rules#6.4`)
  assertStringIncludes(embed.description!, `[6.4](${SITE}/rules#6.4)`)
  assertStringIncludes(embed.description!, `[Rule 6.5](${SITE}/rules#6.5)`)
  assert(!embed.description!.includes('@everyone'))

  const quiet = ruleChangeMessage([parseChange('**Dec 21, 2026** Wording only.'), c], SITE, null, NOW)
  assertEquals(quiet.allowed_mentions, { parse: [] })
  assert(!quiet.content!.includes('<@&'))
  assertEquals(quiet.embeds![0]!.title, 'Rule updates')
  assertStringIncludes(quiet.content!, `<${SITE}/rules#6.4>`)
  // No rule numbers anywhere: links the rulebook.
  assertStringIncludes(ruleChangeMessage([parseChange('**Dec 21, 2026** Wording.')], SITE, null, NOW).content!, `<${SITE}/rules>`)
})

Deno.test('fetchRuleChanges skips local URLs and treats an old build as nothing', async () => {
  let called = 0
  const fake = ((body: string, ok = true) => (() => {
    called++
    return Promise.resolve(new Response(body, { status: ok ? 200 : 404 }))
  }) as unknown as typeof fetch)
  assertEquals(await fetchRuleChanges('http://localhost:5174', fake('{}')), null)
  assertEquals(called, 0)
  assertEquals(await fetchRuleChanges(SITE, fake('<!doctype html>')), null)
  assertEquals(await fetchRuleChanges(SITE, fake('', false)), null)
  const list = await fetchRuleChanges(SITE, fake(JSON.stringify({ version: 1, changes: ['**Dec 21, 2026** 4.2'] })))
  assertEquals(list?.length, 1)
})
