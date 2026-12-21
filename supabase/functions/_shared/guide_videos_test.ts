import { assert, assertEquals } from 'jsr:@std/assert@1'
import { guidePageUrl, guideVideoMessage, guideVideoUrl } from './guide_videos.ts'

const SITE = 'https://theriftleague.netlify.app/'

Deno.test('guide video links point at the site', () => {
  assertEquals(guideVideoUrl('match_day', SITE), 'https://theriftleague.netlify.app/videos/rl-match-day.mp4')
  assertEquals(guidePageUrl('create_team', SITE), 'https://theriftleague.netlify.app/guides#create-a-team')
})

Deno.test('guide video message: bare .mp4 link for the player, page link without a preview, no pings', () => {
  const m = guideVideoMessage('match_day', SITE)
  const lines = m.content!.split('\n')
  assertEquals(lines[1], 'https://theriftleague.netlify.app/videos/rl-match-day.mp4')
  assert(lines[0].includes('<https://theriftleague.netlify.app/guides#match-day>'))
  assert(lines[0].includes('How to play your match'))
  assertEquals(m.allowed_mentions, { parse: [] })
  assertEquals(m.embeds, undefined)
})
