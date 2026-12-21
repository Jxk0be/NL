<script setup lang="ts">
/**
 * The signed-out landing page. The hero is plain on purpose: the league name set solid and large on
 * the left, the logo art big and sharp on the right in a soft violet light. Below it a thin violet
 * spine runs down the page and every section hangs off it. The only motion is the logo and copy
 * fading in once on load; reduced motion gets the finished frame.
 */
import { computed } from 'vue'
import { ArrowRight } from 'lucide-vue-next'
import UiButton from '@/components/ui/UiButton.vue'
import UiCountdown from '@/components/ui/UiCountdown.vue'
import UiLoadGate from '@/components/ui/UiLoadGate.vue'
import MatchCard from '@/components/match/MatchCard.vue'
import DiscordGlyph from '@/components/brand/DiscordGlyph.vue'
import { navIcons } from '@/components/layout/navIcons'
import logoArt from '@/assets/brand/logo-960.webp'
import logoArtLarge from '@/assets/brand/logo-1440.webp'
import { site } from '@/config/site'
import type { NavIcon } from '@/config/site'
import { homeContent } from '@/content/home'
import { currentWeek, useSeasonSchedule } from '@/composables/useMatches'
import { useLiveBroadcasts } from '@/composables/useBroadcasts'
import { useSiteCounts } from '@/composables/useStats'
import { useReady } from '@/composables/useReady'
import { streamPlatform } from '@/lib/broadcast'
import { byPlay } from '@/lib/matchGroups'
import { formatLeagueTime, toZoned } from '@/lib/time'

const c = homeContent.landing
const { season, matches, loading } = useSeasonSchedule()
const { live, loaded: liveLoaded } = useLiveBroadcasts()
const { counts, loading: countsLoading } = useSiteCounts()
const ready = useReady(() => loading.value || countsLoading.value || !liveLoaded.value)

const now = Date.now()
const week = computed(() => (matches.value.length ? currentWeek(matches.value, now) : null))

/** One plain sentence about where the league is right now. */
const status = computed(() => {
  const s = season.value
  if (!s) return { title: 'The first season is being set up', body: 'Join the Discord to hear the moment signups open.' }
  if (s.status === 'signups') return { title: `${s.name} signups are open`, body: 'Teams are forming now. Start one, or post as a free agent and get picked up.' }
  if (s.status === 'regular') return { title: week.value ? `${s.name}, week ${week.value}` : `${s.name} is underway`, body: 'Free agents can still be signed until the roster lock.' }
  if (s.status === 'playoffs') return { title: `${s.name} playoffs`, body: 'The top 8 play it out in one night.' }
  return { title: `${s.name} is being set up`, body: 'Join the Discord to hear the moment signups open.' }
})
const tally = computed(() => {
  const n = counts.value
  if (!n || n.players < 1) return null
  const one = (k: number, a: string, b: string) => `${k} ${k === 1 ? a : b}`
  return `${one(n.players, 'player', 'players')}, ${one(n.teams, 'team', 'teams')} and ${one(n.matches, 'match', 'matches')} on the record so far.`
})

const upcoming = computed(() =>
  matches.value
    .filter((m) => !m.timeTbd && new Date(m.scheduledAt).getTime() > now - 3 * 3600_000 && !['confirmed', 'forfeit', 'cancelled'].includes(m.status))
    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
)
const nextNight = computed(() => {
  const first = upcoming.value[0]
  if (!first) return null
  const date = toZoned(first.scheduledAt, season.value?.timezone).date
  return {
    startsAt: first.scheduledAt,
    isTonight: date === toZoned(new Date(now).toISOString(), season.value?.timezone).date,
    matches: upcoming.value.filter((m) => toZoned(m.scheduledAt, season.value?.timezone).date === date).sort(byPlay).slice(0, 4),
  }
})
const latest = computed(() =>
  matches.value
    .filter((m) => (m.status === 'confirmed' || m.status === 'forfeit') && m.counted)
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))
    .slice(0, 4),
)

const seasonParts = computed(() => {
  const regular = season.value?.regular_weeks ?? 8
  return c.season.map((p) => (p.name === 'Regular season' ? { ...p, weeks: regular, note: `${regular} weeks, two best-of-5 series a week` } : p))
})
const totalWeeks = computed(() => seasonParts.value.reduce((n, p) => n + p.weeks, 0))
</script>

<template>
  <div class="landing">
    <!-- Hero: the torn wordmark and the glowing R -->
    <section class="hero relative isolate overflow-hidden border-b border-line" aria-labelledby="landing-title">
      <div class="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 pt-10 pb-14 sm:px-6 sm:pt-14 lg:grid-cols-[1fr_auto] lg:gap-12 lg:pb-20">
        <div class="hero-copy order-2 lg:order-1">
          <h1 id="landing-title" class="wordmark">
            <span class="wordmark-big">Rift</span>
            <span class="wordmark-rule" aria-hidden="true" />
            <span class="wordmark-small">League</span>
          </h1>
          <p class="mt-8 max-w-xl text-lg leading-relaxed text-muted">{{ c.intro }}</p>
          <div class="mt-8 flex flex-col gap-3 sm:flex-row">
            <UiButton to="/login" variant="accent" size="lg">Sign in with Discord</UiButton>
            <UiButton :href="site.discordInviteUrl" variant="secondary" size="lg">
              <DiscordGlyph class="size-4" aria-hidden="true" />Join the Discord
            </UiButton>
          </div>
        </div>
        <div class="hero-art order-1 lg:order-2">
          <img
            :src="logoArt"
            :srcset="`${logoArt} 905w, ${logoArtLarge} 1358w`"
            sizes="(min-width: 1280px) 30rem, (min-width: 1024px) 26rem, (min-width: 640px) 18rem, 13rem"
            alt=""
            width="905"
            height="960"
            class="hero-logo"
            decoding="async"
            fetchpriority="high"
          />
        </div>
      </div>
    </section>

    <UiLoadGate :ready="ready" size="panel" label="Loading the league…">
      <div class="spine mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <!-- Where the league is right now -->
        <section class="node" aria-labelledby="status-title">
          <h2 id="status-title" class="font-heading text-3xl sm:text-4xl">{{ status.title }}</h2>
          <p class="mt-2 max-w-2xl text-muted">{{ status.body }}</p>
          <p v-if="tally" class="tnum mt-3 whitespace-normal text-sm text-text">{{ tally }}</p>
        </section>

        <!-- Live now -->
        <section v-if="live.length" class="node node-live" aria-labelledby="live-title">
          <h2 id="live-title" class="font-heading text-2xl">On stream now</h2>
          <ul class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <li v-for="b in live" :key="b.matchId" class="chamfer relative flex items-center gap-3 border border-accent-dim bg-surface p-4 [--chamfer-line:var(--color-accent-dim)]">
              <span class="min-w-0 flex-1">
                <RouterLink :to="`/matches/${b.matchId}`" class="block truncate font-heading text-lg link-hover">{{ b.homeTag }} vs {{ b.awayTag }}</RouterLink>
                <span class="block truncate text-xs text-muted">Cast by {{ b.caster }} on {{ streamPlatform(b.url) }}</span>
              </span>
              <UiButton :to="{ path: '/watch', query: { match: b.matchId } }" variant="accent" size="sm">Watch<span class="sr-only"> {{ b.homeName }} vs {{ b.awayName }}</span></UiButton>
            </li>
          </ul>
        </section>

        <!-- Next match night -->
        <section v-if="nextNight" class="node" aria-labelledby="next-title">
          <div class="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="next-title" class="font-heading text-2xl">{{ nextNight.isTonight ? 'Tonight' : 'Next matches' }}</h2>
              <p class="mt-1 text-sm text-muted">{{ formatLeagueTime(nextNight.startsAt, season?.timezone) }}</p>
            </div>
            <UiCountdown :to="nextNight.startsAt" ended-label="Matches are on" />
          </div>
          <ul class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <li v-for="m in nextNight.matches" :key="m.id" class="min-w-0"><MatchCard :match="m" /></li>
          </ul>
        </section>

        <!-- How to join: a real sequence, so it's numbered -->
        <section class="node" aria-labelledby="join-title">
          <h2 id="join-title" class="font-heading text-3xl sm:text-4xl">From sign-in to your first match</h2>
          <ol class="mt-8 grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
            <li v-for="(s, i) in c.steps" :key="s.title" class="step">
              <span class="step-num tnum" aria-hidden="true">{{ i + 1 }}</span>
              <h3 class="mt-3 font-heading text-xl">{{ s.title }}</h3>
              <p class="mt-1 text-sm leading-relaxed text-muted">{{ s.body }}</p>
            </li>
          </ol>
        </section>

        <!-- The season's shape, to scale -->
        <section class="node" aria-labelledby="season-title">
          <h2 id="season-title" class="font-heading text-3xl sm:text-4xl">One season, start to finish</h2>
          <p class="mt-2 max-w-2xl text-muted">Every match is on the schedule from day one, at a set night and time. Can't make it? Ask the other team to move it with /reschedule. The top 8 of each division meet in the playoffs.</p>
          <ol class="season-bar mt-8" :aria-label="`A season is about ${totalWeeks} weeks`">
            <li v-for="p in seasonParts" :key="p.name" :style="{ flexGrow: p.weeks, '--share': `${Math.max(12, Math.round((p.weeks / totalWeeks) * 100))}%` }" :class="{ 'is-finale': p.name === 'Playoffs' }">
              <span class="season-fill" aria-hidden="true" />
              <span class="mt-3 block font-heading text-lg">{{ p.name }}</span>
              <span class="block text-sm text-muted">{{ p.note }}</span>
            </li>
          </ol>
        </section>

        <!-- Latest results -->
        <section v-if="latest.length" class="node" aria-labelledby="results-title">
          <div class="flex items-end justify-between gap-4">
            <h2 id="results-title" class="font-heading text-2xl">Latest results</h2>
            <RouterLink to="/matches" class="text-sm link">All matches</RouterLink>
          </div>
          <ul class="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-2">
            <li v-for="m in latest" :key="m.id" class="min-w-0"><MatchCard :match="m" layout="row" /></li>
          </ul>
        </section>

        <!-- What else is here -->
        <section class="node" aria-labelledby="more-title">
          <h2 id="more-title" class="font-heading text-3xl sm:text-4xl">Between league nights</h2>
          <ul class="mt-6 grid grid-cols-1 border-t border-line sm:grid-cols-2">
            <li v-for="e in c.extras" :key="e.title" class="border-b border-line sm:odd:border-r sm:odd:pr-6 sm:even:pl-6">
              <RouterLink :to="e.to" class="ring-focus group flex gap-4 py-5">
                <component :is="navIcons[e.icon as NavIcon]" class="mt-1 size-5 shrink-0 text-accent" aria-hidden="true" />
                <span class="min-w-0 flex-1">
                  <span class="block font-heading text-xl group-hover:underline group-hover:decoration-accent group-hover:underline-offset-4">{{ e.title }}</span>
                  <span class="mt-1 block text-sm leading-relaxed text-muted">{{ e.body }}</span>
                </span>
                <ArrowRight class="mt-1.5 size-4 shrink-0 text-faint transition-colors group-hover:text-text" aria-hidden="true" />
              </RouterLink>
            </li>
          </ul>
        </section>

        <!-- Final call: the void the R comes out of -->
        <section class="node node-end" aria-labelledby="cta-title">
          <div class="void chamfer relative isolate overflow-hidden border border-accent-dim px-6 py-10 [--chamfer-line:var(--color-accent-dim)] [--cut:20px] sm:px-10 sm:py-14">
            <img :src="logoArt" alt="" class="void-logo" aria-hidden="true" />
            <h2 id="cta-title" class="font-heading text-4xl sm:text-5xl">{{ c.cta.title }}</h2>
            <p class="mt-3 max-w-md text-text/85">{{ c.cta.body }}</p>
            <div class="mt-8">
              <UiButton to="/login" variant="accent" size="lg">Sign in with Discord</UiButton>
            </div>
          </div>
        </section>
      </div>
    </UiLoadGate>
  </div>
</template>

<style scoped>
.landing {
  --void: #120a1f;
  --core: #e6d2ff;
}

/* Hero ground: ink, faint stone cracks, one round violet light behind the logo. */
.hero {
  background:
    radial-gradient(circle at var(--glow-x, 50%) var(--glow-y, 9rem), rgb(178 107 255 / 0.2), rgb(120 40 220 / 0.08) 14rem, transparent 22rem),
    var(--crack-bone),
    var(--color-bg);
  background-size: auto, 180px 180px, auto;
}
@media (min-width: 640px) {
  .hero {
    --glow-y: 11rem;
  }
}
@media (min-width: 1024px) {
  .hero {
    --glow-x: 74%;
    --glow-y: 50%;
    background:
      radial-gradient(circle at var(--glow-x) var(--glow-y), rgb(178 107 255 / 0.2), rgb(120 40 220 / 0.08) 18rem, transparent 30rem),
      var(--crack-bone),
      var(--color-bg);
    background-size: auto, 180px 180px, auto;
  }
}

/* The name, set solid: RIFT, a short violet rule, LEAGUE tracked out under it (the logo lockup's shape). */
.wordmark {
  display: flex;
  width: fit-content;
  flex-direction: column;
  font-family: var(--font-display);
  font-weight: 800;
  text-transform: uppercase;
  line-height: 0.82;
}
.wordmark-big {
  font-size: clamp(5.5rem, 22vw, 11rem);
  letter-spacing: 0.01em;
  color: var(--color-text);
}
.wordmark-rule {
  display: block;
  width: 4.5rem;
  height: 3px;
  margin: 1.1rem 0 1rem;
  background: var(--color-accent);
}
.wordmark-small {
  font-size: clamp(1.6rem, 6.2vw, 3.1rem);
  letter-spacing: 0.5em;
  margin-right: -0.5em;
  color: var(--color-muted);
}

.hero-art {
  display: flex;
  justify-content: center;
}
.hero-logo {
  width: 13rem;
  height: auto;
  animation: logo-in 800ms 100ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
}
@media (min-width: 640px) {
  .hero-logo {
    width: 18rem;
  }
}
@media (min-width: 1024px) {
  .hero-logo {
    width: 26rem;
  }
}
@media (min-width: 1280px) {
  .hero-logo {
    width: 30rem;
  }
}
.hero-copy {
  animation: copy-in 600ms 250ms ease-out both;
}

/* Below the hero: a thin violet spine that every section hangs off. */
.spine {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4.5rem;
}
.spine::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 3.5rem;
  left: calc(1rem + 3px);
  width: 1px;
  background: linear-gradient(180deg, var(--color-accent), rgb(178 107 255 / 0.25) 30%, rgb(178 107 255 / 0.25) 85%, var(--color-accent));
}
.node {
  position: relative;
  padding-left: 1.75rem;
}
/* A small diamond on the spine marks each section. */
.node::before {
  content: '';
  position: absolute;
  top: 0.6rem;
  left: 0;
  width: 7px;
  height: 7px;
  transform: rotate(45deg);
  background: var(--color-bg);
  border: 1px solid var(--color-accent);
}
.node-live::before,
.node-end::before {
  background: var(--color-accent);
  box-shadow: 0 0 10px var(--color-accent);
}
@media (min-width: 640px) {
  .spine::before {
    left: calc(1.5rem + 3px);
  }
  .node {
    padding-left: 2.75rem;
  }
}

/* Steps: big outlined numbers sit on a short violet rule. */
.step-num {
  display: block;
  font-family: var(--font-display);
  font-size: 3.5rem;
  font-weight: 800;
  line-height: 1;
  color: transparent;
  -webkit-text-stroke: 1px var(--color-accent);
}
.step {
  border-top: 1px solid var(--color-line);
  padding-top: 1rem;
}

/* Season bar: each part's width is its length in weeks. */
.season-bar {
  display: flex;
  gap: 4px;
}
.season-bar li {
  flex-basis: 0;
  min-width: 0;
}
.season-fill {
  display: block;
  height: 0.75rem;
  background: var(--color-surface-3);
  border-top: 1px solid var(--color-line-strong);
}
.season-bar li:nth-child(2) .season-fill {
  background: linear-gradient(90deg, var(--color-surface-3), rgb(178 107 255 / 0.35));
}
.season-bar .is-finale {
  min-width: 9rem;
}
.season-bar .is-finale .season-fill {
  background: var(--color-accent);
  border-color: var(--core);
  box-shadow: 0 0 14px rgb(178 107 255 / 0.6);
}
@media (max-width: 639px) {
  .season-bar {
    flex-direction: column;
    gap: 1.25rem;
  }
  .season-bar .is-finale {
    min-width: 0;
  }
  /* Stacked on phones, each bar keeps its share of the season as its width. */
  .season-fill {
    width: var(--share);
  }
}

/* Final call. */
.void {
  background: radial-gradient(30rem 22rem at 85% 50%, rgb(178 107 255 / 0.22), transparent 70%), var(--void);
}
.void-logo {
  position: absolute;
  z-index: -1;
  right: -4rem;
  top: 50%;
  width: 22rem;
  transform: translateY(-50%);
  opacity: 0.22;
}
@media (max-width: 639px) {
  .void-logo {
    right: -7rem;
    opacity: 0.14;
  }
}

@keyframes logo-in {
  from {
    opacity: 0;
    transform: scale(0.94);
  }
}
@keyframes copy-in {
  from {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .hero-logo,
  .hero-copy {
    animation: none;
  }
}
</style>
