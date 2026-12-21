import { describe, expect, it } from 'vitest'
import { weekBoard } from '../homeWeek'
import { zonedToUtc } from '../time'

const at = (date: string, time = '21:00') => zonedToUtc(date, time).toISOString()
const m = (id: string, date: string, extra: Partial<{ timeTbd: boolean; status: string }> = {}) => ({
  id,
  scheduledAt: at(date),
  timeTbd: false,
  status: 'scheduled',
  ...extra,
})
// Wednesday, Jan 6, 2027, noon Eastern.
const NOW = Date.parse(at('2027-01-06', '12:00'))

describe('weekBoard', () => {
  it('lays out this week Monday to Sunday with each day’s matches', () => {
    const b = weekBoard([m('a', '2027-01-04'), m('b', '2027-01-06'), m('c', '2027-01-06'), m('d', '2027-01-10'), m('x', '2027-01-12')], NOW)!
    expect(b.current).toBe(true)
    expect(b.monday).toBe('2027-01-04')
    expect(b.days.map((d) => d.weekday)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
    expect(b.days.map((d) => d.matches.length)).toEqual([1, 0, 2, 0, 0, 0, 1])
    expect(b.total).toBe(4)
    expect(b.days[2]!.isToday).toBe(true)
    expect(b.days[0]!.isPast).toBe(true)
    expect(b.days[0]!.day).toBe('Jan 4')
  })
  it('skips canceled matches and ones with no time yet', () => {
    const b = weekBoard([m('a', '2027-01-05', { status: 'cancelled' }), m('b', '2027-01-05', { timeTbd: true }), m('c', '2027-01-07')], NOW)!
    expect(b.total).toBe(1)
  })
  it('shows the next week with matches when this week has none', () => {
    const b = weekBoard([m('a', '2027-01-20')], NOW)!
    expect(b.current).toBe(false)
    expect(b.monday).toBe('2027-01-18')
    expect(b.days.some((d) => d.isToday)).toBe(false)
  })
  it('has no board with nothing this week or ahead', () => {
    expect(weekBoard([m('a', '2026-12-20')], NOW)).toBeNull()
    expect(weekBoard([], NOW)).toBeNull()
  })
})
