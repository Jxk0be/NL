/** Home page copy. Keep league facts in step with CLAUDE.md and rules/rulebook.md. */
export const homeContent = {
  eyebrow: 'Call of Duty · NA · Gold to Iridescent',
  headline: 'One league. Every map matters.',
  intro: 'Follow the standings, match results, and player performances as the RL season unfolds.',
  /** Between seasons (the season's own name and status show while there's one). */
  status: 'Next season · Signups open soon',
  /** Logged-out landing page (components/home/LandingPage.vue). */
  landing: {
    intro: 'A free, invite-only Call of Duty league for NA players ranked Gold to Iridescent, in two divisions. Real seasons, every map on the record, and a Discord bot that runs match day.',
    /** The four steps from visitor to playing. */
    steps: [
      { title: 'Sign in with Discord', body: 'Your Discord account is your league account. Nothing else to sign up for.' },
      { title: 'Set up your profile', body: 'Add your Activision ID, platform and rank. The league is for Gold to Iridescent: Open is Gold to Diamond, Upper is Crimson and Iridescent.' },
      { title: 'Find a team', body: 'Start one while signups are open, or post as a free agent so captains can invite you.' },
      { title: 'Play your week', body: 'Your team gets a channel with its opponent. Agree a time, check in, report the maps.' },
    ],
    /** Season shape: weeks drive the bar's proportions. */
    season: [
      { name: 'Preseason', weeks: 2, note: '2 weeks of cast warm-up matches' },
      { name: 'Regular season', weeks: 8, note: '8 weeks, two best-of-3 series a week' },
      { name: 'Playoffs', weeks: 1, note: 'Top 8, one night, single elimination' },
    ],
    extras: [
      { icon: 'watch', title: 'Broadcasts', body: 'Casters stream the big matches. Replays stay on the Watch page.', to: '/watch' },
      { icon: 'pickem', title: "Pick'em", body: 'Call the playoff bracket and each week’s winners. Free, nothing staked.', to: '/pickem' },
      { icon: 'leaderboard', title: 'Stats and records', body: 'Kills, deaths and map wins for every player, from caster-checked scoreboards.', to: '/leaderboard' },
      { icon: 'audit', title: 'Staff in the open', body: 'Every staff action is in a public log, and staff never rule on their own team.', to: '/audit-log' },
    ],
    cta: {
      title: 'Gold to Iridescent. Prove it.',
      body: 'Entry is free. Sign in with Discord and you can be on a roster tonight.',
    },
  },
  pillars: [
    {
      title: 'Real season structure',
      body: 'Two preseason weeks, an 8-week regular season with two matches a week, then a one-night, top-8 single-elimination playoff.',
    },
    {
      title: 'Verified results',
      body: 'Both captains report every map, results count when the reports agree, and casters record the player stats.',
    },
    {
      title: 'Staff in the open',
      body: 'Every staff action lands in a public audit log, and staff can never rule on their own team.',
    },
  ],
} as const
