/**
 * How-to videos, served from apps/web/public/videos (same files the bot links in Discord:
 * keep the file names in step with _shared/guide_videos.ts). Each id is the page anchor,
 * so /guides#match-day jumps to that video.
 */
export interface GuideVideo {
  id: string
  title: string
  who: string
  length: string
  description: string
  src: string
  poster: string
  steps: string[]
}

export const guideVideos: GuideVideo[] = [
  {
    id: 'create-a-team',
    title: 'How to create a team',
    who: 'For captains',
    length: '42 sec',
    description: 'From signing in to getting your team approved by League Staff.',
    src: '/videos/rl-create-a-team.mp4',
    poster: '/videos/rl-create-a-team.webp',
    steps: [
      'Sign in with Discord and finish your profile',
      'Create your team on My Team',
      'Invite players until you have 4',
      'Send the team application',
      'League Staff approve the team',
    ],
  },
  {
    id: 'match-day',
    title: 'How to play your match',
    who: 'For captains, co-captains and managers',
    length: '1 min',
    description: 'Your match time, moving a match, check-in, the map veto and reporting the score.',
    src: '/videos/rl-match-day.mp4',
    poster: '/videos/rl-match-day.webp',
    steps: [
      'The league sets your match time',
      'Need another time? Both captains agree at least 8 hours before',
      'Check in 15 minutes before the match',
      'Ban and pick maps in the veto',
      'Both captains report the map scores',
    ],
  },
]
