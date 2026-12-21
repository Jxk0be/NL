/**
 * Regular-season schedule generator (circle-method round robin).
 *
 * The season has weeks × matches-per-week "rounds" (8 × 2 = 16). Fixed-time seasons spread each
 * week's matches over all seven days, Monday to Sunday, at the season's match time (`assignDays`:
 * the same number of matches every day give or take one, no team twice on one day, a team's
 * matches spread out); teams that can't make their day move it with a reschedule (both
 * captains, same week). Team-scheduled seasons give every match that week's Sunday deadline instead (rule 6). Each round, every team plays once (or has
 * a bye when the team count is odd). The round robin needs n−1 rounds for n teams (n rounded up
 * to even); when that's fewer than the season's rounds, further cycles repeat it with home and
 * away swapped and the round order rotated, so repeat opponents are spread evenly.
 */
import { addDays, mondayOf, NIGHTS, zonedToUtc, type Night } from './time'

export interface ScheduleOptions {
  teamIds: string[]
  weeks: number
  /** Matches per team per week (season setting `matches_per_week`, 1–7). */
  perWeek: number
  /** Any date in week 1 (YYYY-MM-DD); week 1 starts on its Monday. */
  startDate: string
  /** Wall-clock match time, HH:MM. */
  matchTime: string
  timezone: string
  seed: number
  /**
   * Team-scheduled season: the Sunday deadline (HH:MM); each match's playBy is that week's
   * Sunday at this time.
   */
  playByTime?: string
}

/**
 * Days (0 = Monday … 6 = Sunday) for one week's matches, given round by round (each round = every
 * team once). The week's matches are laid out in order across the seven days, so every day gets
 * the same number give or take one. Later rounds are ordered by when their teams played earlier
 * in the week, which keeps a team's matches about 7 / rounds days apart (2 a week: Mon and Thu,
 * Tue and Fri, …). A team that would still play twice on one day is swapped with another match of
 * the same round. With more than 7 rounds a week someone has to double up.
 */
export function assignDays(rounds: readonly (readonly [string, string])[][]): number[][] {
  const total = rounds.reduce((n, r) => n + r.length, 0)
  const seen = new Map<string, number[]>()
  const avg = (t: string) => {
    const d = seen.get(t)
    return d?.length ? d.reduce((a, b) => a + b, 0) / d.length : null
  }
  let k = 0
  const out = rounds.map((pairs) => {
    const key = (i: number) => {
      const xs = pairs[i]!.map(avg).filter((x): x is number => x !== null)
      return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : i
    }
    const order = pairs.map((_, i) => i).sort((a, b) => key(a) - key(b) || a - b)
    const days = Array<number>(pairs.length)
    for (const i of order) days[i] = Math.floor((k++ * 7) / total)
    pairs.forEach(([a, b], i) => {
      for (const t of [a, b]) seen.set(t, [...(seen.get(t) ?? []), days[i]!])
    })
    return days
  })

  // Repair: a team on the same day twice swaps that match's day with another in its round.
  const dayCount = (t: string, d: number) => {
    let n = 0
    rounds.forEach((pairs, r) => pairs.forEach((p, i) => (p.includes(t) && out[r]![i] === d ? n++ : 0)))
    return n
  }
  const clashes = (r: number, i: number) => rounds[r]![i]!.some((t) => dayCount(t, out[r]![i]!) > 1)
  for (let pass = 0; pass < 3; pass++) {
    rounds.forEach((pairs, r) =>
      pairs.forEach((_, i) => {
        if (!clashes(r, i)) return
        for (let j = 0; j < pairs.length; j++) {
          if (j === i || out[r]![j] === out[r]![i]) continue
          ;[out[r]![i], out[r]![j]] = [out[r]![j]!, out[r]![i]!]
          if (!clashes(r, i) && !clashes(r, j)) return
          ;[out[r]![i], out[r]![j]] = [out[r]![j]!, out[r]![i]!]
        }
      }),
    )
  }
  return out
}

export interface GeneratedMatch {
  week: number // 1-based
  round: number // 1-based across the season
  /** The day it's played (fixed-time seasons), or null when team-scheduled. */
  night: Night | null
  date: string // YYYY-MM-DD in the league time zone
  defaultAt: string // ISO UTC instant (the deadline when team-scheduled)
  /** Team-scheduled: the match has to start by this instant. */
  playBy: string | null
  homeTeamId: string
  awayTeamId: string
}

export interface Schedule {
  matches: GeneratedMatch[]
  /** Teams sitting out each round (odd team counts). */
  byes: { round: number; teamId: string }[]
}

/** Small deterministic PRNG so "Regenerate" with the same seed gives the same schedule. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(items: readonly T[], seed: number): T[] {
  const rand = mulberry32(seed)
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

const BYE = '__bye__'

/** One full round robin: n−1 rounds of pairs [home, away] (n even, may include BYE). */
export function roundRobin(teams: readonly string[]): [string, string][][] {
  const list = teams.length % 2 === 0 ? [...teams] : [...teams, BYE]
  const n = list.length
  const rounds: [string, string][][] = []
  const fixed = list[0]!
  let rotating = list.slice(1)
  for (let r = 0; r < n - 1; r++) {
    const order = [fixed, ...rotating]
    const pairs: [string, string][] = []
    for (let i = 0; i < n / 2; i++) {
      const a = order[i]!
      const b = order[n - 1 - i]!
      // Alternate home/away: the fixed team flips each round; other pairs by position and round.
      const flip = i === 0 ? r % 2 === 1 : (i + r) % 2 === 1
      pairs.push(flip ? [b, a] : [a, b])
    }
    rounds.push(pairs)
    rotating = [rotating[rotating.length - 1]!, ...rotating.slice(0, -1)]
  }
  return rounds
}

export function generateSchedule(opts: ScheduleOptions): Schedule {
  if (opts.teamIds.length < 2) return { matches: [], byes: [] }
  const teamScheduled = Boolean(opts.playByTime)
  const perWeek = Math.min(7, Math.max(1, Math.round(opts.perWeek || 1)))
  const totalRounds = opts.weeks * perWeek
  const base = roundRobin(shuffle(opts.teamIds, opts.seed))

  const matches: GeneratedMatch[] = []
  const byes: Schedule['byes'] = []
  const week1 = mondayOf(opts.startDate)
  // Running home-minus-away balance per team; each match gives home to the team that's had fewer.
  const balance = new Map<string, number>(opts.teamIds.map((id) => [id, 0]))
  const lastHome = new Map<string, boolean>()

  for (let week = 0; week < opts.weeks; week++) {
    const rounds: { round: number; home: string; away: string }[][] = []
    for (let round = week * perWeek; round < Math.min(totalRounds, (week + 1) * perWeek); round++) {
      const cycle = Math.floor(round / base.length)
      // Later cycles: rotate the round order so a cycle doesn't start with the same opponents.
      const pairs = base[(round + cycle) % base.length]!
      const games: { round: number; home: string; away: string }[] = []
      for (const [a, b] of pairs) {
        if (a === BYE || b === BYE) {
          byes.push({ round: round + 1, teamId: a === BYE ? b : a })
          continue
        }
        const ba = balance.get(a) ?? 0
        const bb = balance.get(b) ?? 0
        let aHome: boolean
        if (ba !== bb) aHome = ba < bb
        else if (lastHome.get(a) !== lastHome.get(b)) aHome = !lastHome.get(a) // alternate
        else aHome = cycle % 2 === 0
        const [home, away] = aHome ? [a, b] : [b, a]
        balance.set(home, (balance.get(home) ?? 0) + 1)
        balance.set(away, (balance.get(away) ?? 0) - 1)
        lastHome.set(home, true)
        lastHome.set(away, false)
        games.push({ round: round + 1, home, away })
      }
      rounds.push(games)
    }
    const days = teamScheduled ? [] : assignDays(rounds.map((g) => g.map((x) => [x.home, x.away] as const)))
    rounds.forEach((games, r) =>
      games.forEach((g, i) => {
        const night = teamScheduled ? null : NIGHTS[days[r]![i]!]!
        const date = addDays(week1, week * 7 + (night ? NIGHTS.indexOf(night) : 6))
        const defaultAt = zonedToUtc(date, night ? opts.matchTime : opts.playByTime!, opts.timezone).toISOString()
        matches.push({ week: week + 1, round: g.round, night, date, defaultAt, playBy: teamScheduled ? defaultAt : null, homeTeamId: g.home, awayTeamId: g.away })
      }),
    )
  }
  matches.sort((x, y) => x.defaultAt.localeCompare(y.defaultAt) || x.round - y.round)
  return { matches, byes }
}

/** Per-team counts used by the tests and the preview's fairness summary. */
export function scheduleSummary(schedule: Schedule, teamIds: string[]) {
  return teamIds.map((id) => {
    const games = schedule.matches.filter((m) => m.homeTeamId === id || m.awayTeamId === id)
    const opponents = new Map<string, number>()
    for (const g of games) {
      const opp = g.homeTeamId === id ? g.awayTeamId : g.homeTeamId
      opponents.set(opp, (opponents.get(opp) ?? 0) + 1)
    }
    return {
      teamId: id,
      games: games.length,
      home: games.filter((g) => g.homeTeamId === id).length,
      away: games.filter((g) => g.awayTeamId === id).length,
      byes: schedule.byes.filter((b) => b.teamId === id).length,
      opponents,
    }
  })
}

/** Single-elimination first round for a top-N bracket: 1v8, 4v5, 2v7, 3v6 (for 8). */
export function playoffPairs(seededTeamIds: string[]): [string, string][] {
  const n = seededTeamIds.length
  const order = bracketOrder(n)
  const pairs: [string, string][] = []
  for (let i = 0; i < order.length; i += 2) {
    const hi = seededTeamIds[order[i]! - 1]
    const lo = seededTeamIds[order[i + 1]! - 1]
    if (hi && lo) pairs.push([hi, lo])
  }
  return pairs
}

/** Standard bracket seed order: 8 -> [1,8,4,5,2,7,3,6]. n must be a power of two. */
export function bracketOrder(n: number): number[] {
  let order = [1, 2]
  while (order.length < n) {
    const size = order.length * 2
    order = order.flatMap((s) => [s, size + 1 - s])
  }
  return order
}
