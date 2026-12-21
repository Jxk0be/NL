<script setup lang="ts">
import { computed } from 'vue'
import BrandLogo from '@/components/brand/BrandLogo.vue'
import TeamLogo from '@/components/ui/TeamLogo.vue'
import LeagueTime from '@/components/match/LeagueTime.vue'
import SeasonTrack from '@/components/season/SeasonTrack.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiCountdown from '@/components/ui/UiCountdown.vue'
import UiLoadGate from '@/components/ui/UiLoadGate.vue'
import { useReady } from '@/composables/useReady'
import MatchCard from '@/components/match/MatchCard.vue'
import StandingsTable from '@/components/stats/StandingsTable.vue'
import { site } from '@/config/site'
import { homeContent as c } from '@/content/home'
import { currentWeek, useMyNextMatch, useSeasonSchedule, type MatchCardData } from '@/composables/useMatches'
import { useLeaderboards, useStandings } from '@/composables/useStats'
import { formatWinPct } from '@/lib/leaderboard'
import { useLiveBroadcasts } from '@/composables/useBroadcasts'
import { streamPlatform } from '@/lib/broadcast'
import { weekBoard } from '@/lib/homeWeek'
import { getSeasonPhase, seasonSteps, stepDates } from '@/lib/seasonPhase'
import LandingPage from '@/components/home/LandingPage.vue'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()

const { season, matches, loading } = useSeasonSchedule()
const seasonId = computed(() => season.value?.id)
const { rows: standings, loading: standingsLoading } = useStandings(seasonId, () => null)
const { boards, loading: boardsLoading } = useLeaderboards(seasonId, 1)
const { live, loaded: liveLoaded } = useLiveBroadcasts()

// Render the page only once everything on it has arrived, so sections never pop in or swap.
const ready = useReady(
  () =>
    loading.value ||
    standingsLoading.value ||
    boardsLoading.value ||
    myMatchLoading.value ||
    !liveLoaded.value,
)

const now = Date.now()
const week = computed(() => (matches.value.length ? currentWeek(matches.value, now) : null))
const inSeason = computed(() => season.value?.status === 'regular' || season.value?.status === 'playoffs')

const tz = computed(() => season.value?.timezone)
/** This league week, Monday to Sunday (or the next week with matches). */
const board = computed(() => weekBoard(matches.value, now, tz.value ?? undefined))

const { matchId: myMatchId, loading: myMatchLoading } = useMyNextMatch()
const myMatch = computed(() => matches.value.find((m) => m.id === myMatchId.value) ?? null)
const mySide = computed(() => {
  const m = myMatch.value
  const id = auth.team?.id
  if (!m || !id) return null
  return m.home.id === id ? { us: m.home, them: m.away } : { us: m.away, them: m.home }
})

const hasPreseason = computed(() => matches.value.some((m) => m.stage === 'preseason'))
const steps = computed(() => (season.value ? seasonSteps(season.value, hasPreseason.value) : []))
const phaseKey = computed(() => (season.value ? getSeasonPhase(season.value, new Date(now), hasPreseason.value) : null))
const stepNotes = computed(() => (season.value ? stepDates(season.value) : {}))

const statusLine = computed(() => {
  const s = season.value
  if (!s) return c.status
  if (inSeason.value && week.value) return `${s.name}, week ${week.value} of ${s.regular_weeks}`
  if (s.status === 'signups') return `${s.name}, signups are open`
  return s.name
})
const subLine = computed(() => {
  const b = board.value
  if (b?.current) {
    const left = b.days.flatMap((d) => d.matches).filter((m) => !SETTLED.includes(m.status)).length
    return left
      ? `${b.total} ${b.total === 1 ? 'match' : 'matches'} this week, ${left} still to play.`
      : `All ${b.total} of this week's matches are played.`
  }
  if (b) return `The next matches start the week of ${b.days[0]!.day}.`
  if (season.value?.status === 'signups') return 'Build your roster or find a team before the season starts.'
  return c.intro
})

const SETTLED = ['confirmed', 'forfeit']
function scoreOf(m: MatchCardData, side: 'home' | 'away') {
  if (m.status === 'forfeit') return m.forfeitTeamId === m[side].id || m.doubleForfeit ? 'FF' : 'W'
  return side === 'home' ? m.homeSeries : m.awaySeries
}
const won = (m: MatchCardData, side: 'home' | 'away') => SETTLED.includes(m.status) && m.winnerTeamId === m[side].id
const lost = (m: MatchCardData, side: 'home' | 'away') => SETTLED.includes(m.status) && m.winnerTeamId !== m[side].id

const latest = computed(() =>
  matches.value
    .filter((m) => (m.status === 'confirmed' || m.status === 'forfeit') && m.counted)
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))
    .slice(0, 5),
)
const leaders = computed(() =>
  [
    { label: 'K/D', row: boards.value.kd[0], value: (boards.value.kd[0]?.kd ?? 0).toFixed(2) },
    { label: 'Kills', row: boards.value.kills[0], value: String(boards.value.kills[0]?.kills ?? 0) },
    { label: 'Map win %', row: boards.value.win_pct[0], value: formatWinPct(boards.value.win_pct[0]?.win_pct ?? 0) },
  ].filter((l) => l.row),
)
</script>

<template>
  <!-- Logged out: the landing page (its own data and load gate) -->
  <LandingPage v-if="!auth.isSignedIn" />

  <!--
    Signed in (redesigned Dec 21, 2026, to look nothing like HSL): a personal greeting over the
    emblem, your next match beside it, then the week board (every day of this league week and its
    matches), then results, the table and the leaders.
  -->
  <UiLoadGate v-else :ready="ready" label="Loading the home page…">
    <section class="home-hero relative isolate overflow-hidden border-b border-line" aria-labelledby="home-title">
      <div class="hero-emblem pointer-events-none absolute -z-10" aria-hidden="true"><BrandLogo variant="emblem" :size="620" decorative /></div>
      <div class="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 pt-12 pb-12 sm:px-6 sm:pt-16 lg:grid-cols-[1fr_22rem] lg:items-end">
        <div class="min-w-0">
          <p class="text-sm font-semibold text-accent-strong">{{ statusLine }}</p>
          <h1 id="home-title" class="title-xl mt-3 break-words">Welcome back, {{ auth.displayName }}.</h1>
          <p class="mt-4 max-w-xl text-lg text-muted">{{ subLine }}</p>
          <div class="mt-7 flex flex-wrap gap-3">
            <UiButton to="/dashboard" variant="accent" size="lg">Open your dashboard</UiButton>
            <UiButton :to="inSeason ? '/matches' : '/season'" variant="secondary" size="lg">{{ inSeason ? 'Full schedule' : 'Season hub' }}</UiButton>
          </div>
        </div>

        <aside v-if="myMatch && mySide" class="next-card chamfer relative border border-accent-dim p-5 [--chamfer-line:var(--color-accent-dim)]" aria-labelledby="my-match-title">
          <p id="my-match-title" class="text-sm font-semibold text-accent-strong">Your next match</p>
          <div class="mt-3 flex items-center gap-3">
            <TeamLogo :tag="mySide.us.tag" :name="mySide.us.name" :logo-url="mySide.us.logoUrl" size="md" decorative />
            <span class="font-heading text-sm text-muted">vs</span>
            <TeamLogo :tag="mySide.them.tag" :name="mySide.them.name" :logo-url="mySide.them.logoUrl" size="md" decorative />
            <span class="min-w-0 flex-1 truncate font-heading text-xl">{{ mySide.them.name }}</span>
          </div>
          <p class="mt-3 text-sm text-muted">
            <template v-if="myMatch.timeTbd">No time agreed yet</template>
            <LeagueTime v-else :iso="myMatch.scheduledAt" :timezone="tz ?? undefined" />
          </p>
          <p v-if="!myMatch.timeTbd" class="mt-1 text-sm"><UiCountdown :to="myMatch.scheduledAt" compact ended-label="Under way" /></p>
          <UiButton :to="`/matches/${myMatch.id}`" size="sm" class="mt-4">Open the match</UiButton>
        </aside>
      </div>
      <div v-if="!board && steps.length" class="mx-auto max-w-7xl px-4 sm:px-6">
        <div class="border-t border-line py-4"><SeasonTrack :steps="steps" :current-key="phaseKey" :notes="stepNotes" /></div>
      </div>
    </section>

    <div class="mx-auto flex max-w-7xl flex-col gap-14 px-4 py-12 sm:px-6">
      <!-- Live now -->
      <section v-if="live.length" aria-labelledby="live-title">
        <h2 id="live-title" class="mb-4 flex items-center gap-2 font-heading text-2xl">
          <span class="size-2.5 animate-pulse rounded-full bg-live motion-reduce:animate-none" aria-hidden="true" />
          Live now
        </h2>
        <ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <li v-for="b in live" :key="b.matchId" class="chamfer card-accent relative flex items-center gap-3 border border-accent-dim bg-surface p-4 [--chamfer-line:var(--color-accent-dim)]">
            <span class="min-w-0 flex-1">
              <RouterLink :to="`/matches/${b.matchId}`" class="block truncate font-heading text-lg link-hover">{{ b.homeTag }} vs {{ b.awayTag }}</RouterLink>
              <span class="block truncate text-xs text-muted">Cast by {{ b.caster }} on {{ streamPlatform(b.url) }}</span>
            </span>
            <UiButton :to="{ path: '/watch', query: { match: b.matchId } }" variant="accent" size="sm">Watch<span class="sr-only"> {{ b.homeName }} vs {{ b.awayName }}</span></UiButton>
          </li>
        </ul>
      </section>

      <!-- The week board -->
      <section v-if="board" aria-labelledby="week-title">
        <div class="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="week-title" class="font-heading text-3xl">{{ board.current ? 'This week' : `Week of ${board.days[0]!.day}` }}</h2>
            <p class="mt-1 text-sm text-muted">{{ board.days[0]!.day }} to {{ board.days[6]!.day }}. Times are in your time zone.</p>
          </div>
          <RouterLink to="/matches" class="text-sm link">All matches</RouterLink>
        </div>
        <ol class="week-board grid grid-cols-1 gap-px border border-line bg-line lg:grid-cols-7">
          <li
            v-for="d in board.days"
            :key="d.date"
            class="day relative min-w-0 bg-surface p-3"
            :class="[d.isToday ? 'is-today' : '', d.isPast ? 'is-past' : '', !d.matches.length && !d.isToday ? 'max-lg:hidden' : '']"
            :aria-current="d.isToday ? 'date' : undefined"
          >
            <p class="flex items-baseline justify-between gap-2">
              <span class="font-heading text-lg">{{ d.weekday }}</span>
              <span class="text-xs text-muted">{{ d.isToday ? 'Today' : d.day }}</span>
            </p>
            <ul v-if="d.matches.length" class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
              <li v-for="m in d.matches" :key="m.id">
                <RouterLink :to="`/matches/${m.id}`" class="board-match ring-focus block border border-line bg-surface-2 px-2.5 py-2" :class="m.broadcastLive ? 'is-live' : ''">
                  <span v-for="side in (['home', 'away'] as const)" :key="side" class="flex items-center gap-2 py-0.5">
                    <TeamLogo :tag="m[side].tag" :logo-url="m[side].logoUrl" size="sm" decorative />
                    <span class="min-w-0 flex-1 truncate text-sm font-semibold" :class="lost(m, side) ? 'text-faint' : 'text-text'" :title="m[side].name">{{ m[side].name }}</span>
                    <span v-if="SETTLED.includes(m.status)" class="tnum text-sm" :class="won(m, side) ? 'text-text' : 'text-faint'">{{ scoreOf(m, side) }}</span>
                  </span>
                  <span class="mt-1 block text-xs" :class="m.broadcastLive ? 'text-accent-strong' : 'text-muted'">
                    <template v-if="m.broadcastLive">Live now</template>
                    <template v-else-if="SETTLED.includes(m.status)">Final</template>
                    <LeagueTime v-else :iso="m.scheduledAt" :timezone="tz ?? undefined" short />
                  </span>
                  <span class="sr-only">{{ m.home.name }} vs {{ m.away.name }}</span>
                </RouterLink>
              </li>
            </ul>
            <p v-else class="mt-3 text-xs text-faint">No matches</p>
          </li>
        </ol>
      </section>

      <div v-if="latest.length || standings.length" class="grid grid-cols-1 gap-10 lg:grid-cols-[1.3fr_1fr]">
        <!-- Latest results -->
        <section v-if="latest.length" aria-labelledby="results-title">
          <div class="mb-4 flex items-end justify-between">
            <h2 id="results-title" class="font-heading text-2xl">Latest results</h2>
            <RouterLink to="/matches" class="text-sm link">All results</RouterLink>
          </div>
          <ul class="grid grid-cols-1 gap-2">
            <li v-for="m in latest" :key="m.id" class="min-w-0"><MatchCard :match="m" layout="row" /></li>
          </ul>
        </section>

        <!-- Standings snapshot + leaders -->
        <div class="flex flex-col gap-8">
          <section v-if="standings.length" aria-labelledby="top-title">
            <div class="mb-4 flex items-end justify-between">
              <h2 id="top-title" class="font-heading text-2xl">Top of the table</h2>
              <RouterLink to="/standings" class="text-sm link">Standings</RouterLink>
            </div>
            <StandingsTable :rows="standings.slice(0, 3)" :cutoff="0" caption="Top 3 teams" compact />
          </section>
          <section v-if="leaders.length" aria-labelledby="leaders-title">
            <h2 id="leaders-title" class="mb-4 font-heading text-2xl">Season leaders</h2>
            <dl class="chamfer relative grid grid-cols-3 gap-px overflow-hidden border border-line bg-line">
              <div v-for="l in leaders" :key="l.label" class="min-w-0 bg-surface px-3 py-4 sm:px-4">
                <dt class="text-xs font-semibold text-muted">{{ l.label }}</dt>
                <dd class="tnum mt-1 text-xl font-bold text-text sm:text-2xl">{{ l.value }}</dd>
                <dd class="mt-1 truncate text-xs">
                  <RouterLink v-if="l.row?.user_id" :to="`/players/${l.row.user_id}`" class="link-hover">{{ l.row.name }}</RouterLink>
                  <span v-else>{{ l.row?.name }}</span>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <!-- Players and teams finding each other -->
      <section aria-labelledby="cta-title" class="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="cta-title" class="font-heading text-2xl">Short a player, or looking for a team?</h2>
          <p class="mt-1 max-w-lg text-sm text-muted">Free agents post on the board and in Discord, and captains can invite them while they have an open spot.</p>
        </div>
        <div class="flex flex-wrap gap-3">
          <UiButton to="/free-agents">Free agents</UiButton>
          <UiButton :href="site.discordInviteUrl" variant="secondary">Join the Discord</UiButton>
        </div>
      </section>
    </div>
  </UiLoadGate>
</template>

<style scoped>
/* Violet-black field lit from the upper right, with the emblem large and faint behind it. */
.home-hero {
  background:
    radial-gradient(60rem 30rem at 85% 0%, rgb(178 107 255 / 0.16), transparent 60%),
    linear-gradient(180deg, #120c1a, var(--color-bg));
}
.hero-emblem {
  top: 50%;
  right: -6rem;
  opacity: 0.13;
  transform: translateY(-50%);
}
@media (max-width: 63.99rem) {
  .hero-emblem {
    right: -12rem;
    opacity: 0.08;
  }
}
.next-card {
  background: linear-gradient(160deg, rgb(178 107 255 / 0.12), rgb(18 13 25 / 0.92) 55%);
  backdrop-filter: blur(6px);
}
.day.is-today {
  background: #150f1d;
}
.day.is-today::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: 3px;
  background: var(--color-accent);
}
.day.is-past .board-match {
  opacity: 0.75;
}
.board-match {
  transition: border-color 150ms;
}
.board-match:hover {
  border-color: var(--color-line-strong);
}
.board-match.is-live {
  border-color: var(--color-accent-dim);
}
</style>
