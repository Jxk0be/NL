/**
 * The signed-in home page's week board: the seven days (Monday to Sunday, league time) of this
 * league week with each day's matches. Fixed schedules spread a week's matches over every day, so
 * the board is the quickest read of "what's on". When this week has nothing, it shows the next
 * week that does; with nothing ahead at all there's no board.
 */
import { addDays, LEAGUE_TZ, mondayOf, toZoned } from './time'

export interface BoardMatch {
  id: string
  scheduledAt: string
  timeTbd: boolean
  status: string
}

export interface BoardDay<M extends BoardMatch> {
  date: string
  /** "Mon" */
  weekday: string
  /** "Jan 4" */
  day: string
  isToday: boolean
  isPast: boolean
  matches: M[]
}

export interface WeekBoard<M extends BoardMatch> {
  /** True when it's the week we're in; false when it's the next week with matches. */
  current: boolean
  monday: string
  days: BoardDay<M>[]
  total: number
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

function label(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' })
}

export function weekBoard<M extends BoardMatch>(matches: readonly M[], now = Date.now(), tz = LEAGUE_TZ): WeekBoard<M> | null {
  const dated = matches
    .filter((m) => !m.timeTbd && m.status !== 'cancelled')
    .map((m) => ({ m, date: toZoned(m.scheduledAt, tz).date }))
    .sort((a, b) => a.m.scheduledAt.localeCompare(b.m.scheduledAt))
  const today = toZoned(new Date(now).toISOString(), tz).date
  const thisMonday = mondayOf(today)
  const inWeek = (monday: string) => dated.filter((x) => x.date >= monday && x.date <= addDays(monday, 6))

  let monday = thisMonday
  let current = true
  if (!inWeek(monday).length) {
    const next = dated.find((x) => new Date(x.m.scheduledAt).getTime() > now)
    if (!next) return null
    monday = mondayOf(next.date)
    current = false
  }
  const week = inWeek(monday)
  const days = WEEKDAYS.map((weekday, i) => {
    const date = addDays(monday, i)
    return {
      date,
      weekday,
      day: label(date),
      isToday: date === today,
      isPast: date < today,
      matches: week.filter((x) => x.date === date).map((x) => x.m),
    }
  })
  return { current, monday, days, total: week.length }
}
