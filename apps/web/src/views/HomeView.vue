<script setup lang="ts">
import { computed } from 'vue'
import BrandLogo from '@/components/brand/BrandLogo.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiCountdown from '@/components/ui/UiCountdown.vue'
import UiLoadGate from '@/components/ui/UiLoadGate.vue'
import { useReady } from '@/composables/useReady'
import MatchCard from '@/components/match/MatchCard.vue'
import StandingsTable from '@/components/stats/StandingsTable.vue'
import { site } from '@/config/site'
import { homeContent as c } from '@/content/home'
import { currentWeek, useSeasonSchedule } from '@/composables/useMatches'
import { useLeaderboards, useStandings } from '@/composables/useStats'
import { formatWinPct } from '@/lib/leaderboard'
import { byPlay } from '@/lib/matchGroups'
import { useLiveBroadcasts } from '@/composables/useBroadcasts'
import { streamPlatform } from '@/lib/broadcast'
import { formatLeagueTime, toZoned } from '@/lib/time'
import { ArrowRight } from 'lucide-vue-next'
import LandingPage from '@/components/home/LandingPage.vue'
import HeroBackdrop from '@/components/home/HeroBackdrop.vue'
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
    !liveLoaded.value,
)

const now = Date.now()
const week = computed(() => (matches.value.length ? currentWeek(matches.value, now) : null))
const inSeason = computed(() => season.value?.status === 'regular' || season.value?.status === 'playoffs')

// Tonight (league date) or the next match night.
const upcoming = computed(() =>
  matches.value
    // Matches without an agreed time yet (team-scheduled) only show once they have one.
    .filter((m) => !m.timeTbd && new Date(m.scheduledAt).getTime() > now - 3 * 3600_000 && !['confirmed', 'forfeit', 'cancelled'].includes(m.status))
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
)
const nextNight = computed(() => {
  const first = upcoming.value[0]
  if (!first) return null
  const date = toZoned(first.scheduledAt, season.value?.timezone).date
  return {
    date,
    isTonight: date === toZoned(new Date(now).toISOString(), season.value?.timezone).date,
    startsAt: first.scheduledAt,
    matches: upcoming.value.filter((m) => toZoned(m.scheduledAt, season.value?.timezone).date === date).sort(byPlay),
  }
})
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

  <UiLoadGate v-else :ready="ready" label="Loading the home page…">
    <!-- Signed in -->
      <section class="relative isolate overflow-hidden border-b border-line bg-bg" aria-labelledby="home-title">
        <HeroBackdrop class="-z-10" focus="right" />
        <div class="relative mx-auto grid grid-cols-1 max-w-7xl gap-10 px-4 pt-10 pb-14 sm:px-6 sm:pt-14 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div>
            <RouterLink
              to="/dashboard"
              class="rise chamfer ring-focus texture-crack relative mb-8 flex items-center justify-between gap-4 border border-line bg-surface/90 p-4 transition-colors hover:border-line-strong hover:bg-surface-2 hover:[--chamfer-line:var(--color-line-strong)]"
            >
              <span>
                <span class="eyebrow block text-faint">Your dashboard</span>
                <span class="font-heading text-xl">Next match, to-dos and your team</span>
              </span>
              <ArrowRight class="size-5 shrink-0 text-text" aria-hidden="true" />
            </RouterLink>
            <span class="rise inline-block" style="--rise-delay: 100ms"><UiBadge variant="accent">
              <template v-if="season && inSeason && week">{{ season.name }} · Week {{ week }}</template>
              <template v-else-if="season">{{ season.name }} · {{ season.status === 'signups' ? 'Signups open' : season.status }}</template>
              <template v-else>{{ c.status }}</template>
            </UiBadge></span>
            <p class="rise eyebrow-line mt-6 text-muted" style="--rise-delay: 160ms">{{ c.eyebrow }}</p>
            <h1 id="home-title" class="rise title-xl mt-3 [text-shadow:0_4px_24px_rgb(0_0_0/0.6)]" style="--rise-delay: 240ms">{{ c.headline }}</h1>
            <p class="rise mt-6 max-w-xl text-lg text-muted" style="--rise-delay: 340ms">{{ c.intro }}</p>
            <div class="rise mt-8 flex flex-wrap gap-3" style="--rise-delay: 440ms">
              <UiButton :to="inSeason ? '/matches' : '/season'" variant="accent" size="lg">{{ inSeason ? 'See the schedule' : 'Season hub' }}</UiButton>
              <UiButton :href="site.discordInviteUrl" variant="secondary" size="lg">Discord</UiButton>
            </div>
          </div>
          <div class="relative hidden justify-center lg:flex"><BrandLogo :size="360" variant="full" decorative /></div>
        </div>
      </section>

    <div class="mx-auto flex max-w-7xl flex-col gap-14 px-4 py-14 sm:px-6">
      <!-- Live now -->
      <section v-if="live.length" v-reveal aria-labelledby="live-title">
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

      <!-- Next match night -->
      <section v-if="nextNight" v-reveal aria-labelledby="next-title">
        <template v-if="nextNight">
          <div class="mb-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p class="eyebrow-line text-muted">{{ nextNight.isTonight ? "Today's matches" : 'Next matches' }}</p>
              <h2 id="next-title" class="mt-1 font-heading text-3xl">{{ formatLeagueTime(nextNight.startsAt, season?.timezone) }}</h2>
            </div>
            <UiCountdown :to="nextNight.startsAt" ended-label="Matches are on" />
          </div>
          <ul class="grid grid-cols-1 gap-3 sm:grid-cols-2" :class="nextNight.matches.length % 4 ? 'lg:grid-cols-3' : 'xl:grid-cols-4'">
            <li v-for="(m, i) in nextNight.matches" :key="m.id" v-reveal="i * 70" class="min-w-0"><MatchCard :match="m" /></li>
          </ul>
        </template>
      </section>

      <div v-if="latest.length || standings.length" v-reveal class="grid grid-cols-1 gap-10 lg:grid-cols-[1.3fr_1fr]">
        <!-- Latest results -->
        <section v-if="latest.length" aria-labelledby="results-title">
          <div class="mb-4 flex items-end justify-between">
            <h2 id="results-title" class="font-heading text-2xl">Latest results</h2>
            <RouterLink to="/matches" class="text-sm link">All matches →</RouterLink>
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
              <RouterLink to="/standings" class="text-sm link">Standings →</RouterLink>
            </div>
            <StandingsTable :rows="standings.slice(0, 3)" :cutoff="0" caption="Top 3 teams" compact />
          </section>
          <section v-if="leaders.length" aria-labelledby="leaders-title">
            <h2 id="leaders-title" class="mb-4 font-heading text-2xl">Season leaders</h2>
            <dl class="chamfer relative grid grid-cols-3 gap-px overflow-hidden border border-line bg-line">
              <div v-for="l in leaders" :key="l.label" class="min-w-0 bg-surface px-3 py-4 sm:px-4">
                <dt class="eyebrow text-muted">{{ l.label }}</dt>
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

      <!-- League pillars (signed in, before the season has results) -->
      <section v-if="!latest.length" v-reveal aria-labelledby="pillars-title">
        <p class="eyebrow-line text-faint">The league</p>
        <h2 id="pillars-title" class="mt-3 font-heading text-3xl sm:text-4xl">Built like a pro circuit</h2>
        <div class="chamfer relative mt-8 grid grid-cols-1 gap-px overflow-hidden border border-line bg-line md:grid-cols-3">
          <article v-for="(p, i) in c.pillars" :key="p.title" class="bg-surface p-6 sm:p-8">
            <p class="tnum text-sm font-bold text-faint" aria-hidden="true">0{{ i + 1 }}</p>
            <h3 class="mt-3 font-heading text-xl">{{ p.title }}</h3>
            <p class="mt-2 text-sm leading-relaxed text-muted">{{ p.body }}</p>
          </article>
        </div>
      </section>

      <!-- Looking for players -->
      <section v-reveal aria-labelledby="cta-title" class="chamfer texture-crack relative flex flex-col gap-6 border border-line bg-surface p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <h2 id="cta-title" class="font-heading text-2xl">Looking for players?</h2>
          <p class="mt-1 max-w-lg text-sm text-muted">Free agents post on the board and in Discord. Captains can invite them while they have an open spot.</p>
        </div>
        <div class="flex flex-wrap gap-3">
          <UiButton to="/free-agents">Free agents</UiButton>
          <UiButton :href="site.discordInviteUrl" variant="secondary">Join the Discord</UiButton>
        </div>
      </section>
    </div>
  </UiLoadGate>
</template>
