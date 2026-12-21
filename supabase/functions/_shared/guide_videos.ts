/**
 * The league's how-to videos, hosted on the site (apps/web/public/videos; the /guides page is
 * apps/web/src/content/guides.ts: keep the file names in step). A direct .mp4 link in a
 * message's content makes Discord show a player in the channel, so the bot posts the video as
 * its own message under a channel's intro.
 */
import type { MessagePayload } from './discord.ts'

export const GUIDE_VIDEOS = {
  create_team: { id: 'create-a-team', file: 'rl-create-a-team.mp4', title: 'How to create a team', length: '42 sec' },
  match_day: { id: 'match-day', file: 'rl-match-day.mp4', title: 'How to play your match', length: '1 min' },
} as const

export type GuideVideoKey = keyof typeof GUIDE_VIDEOS

const trim = (siteUrl: string) => siteUrl.replace(/\/+$/, '')

export const guideVideoUrl = (key: GuideVideoKey, siteUrl: string) => `${trim(siteUrl)}/videos/${GUIDE_VIDEOS[key].file}`

/** The video's spot on the /guides page. */
export const guidePageUrl = (key: GuideVideoKey, siteUrl: string) => `${trim(siteUrl)}/guides#${GUIDE_VIDEOS[key].id}`

/**
 * One message: a line naming the video, then the .mp4 link Discord turns into a player. The
 * /guides link is in angle brackets so it doesn't add a second preview. No pings.
 */
export function guideVideoMessage(key: GuideVideoKey, siteUrl: string): MessagePayload {
  const v = GUIDE_VIDEOS[key]
  return {
    allowed_mentions: { parse: [] },
    content: `▶️ **${v.title}** (${v.length}). New to this? Watch it here, or on the site: <${guidePageUrl(key, siteUrl)}>\n${guideVideoUrl(key, siteUrl)}`,
  }
}
