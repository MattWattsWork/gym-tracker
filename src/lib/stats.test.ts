import { describe, expect, it } from 'vitest'
import { summaryStats, weekStart } from './stats'

describe('weekStart', () => {
  it('returns the Monday of the week', () => {
    expect(weekStart('2026-11-20')).toBe('2026-11-16') // Friday
    expect(weekStart('2026-11-16')).toBe('2026-11-16') // Monday
    expect(weekStart('2026-11-22')).toBe('2026-11-16') // Sunday
    expect(weekStart('2026-03-01')).toBe('2026-02-23') // Sunday, across a month
  })
})

describe('summaryStats', () => {
  const dates = [
    '2026-11-20',
    '2026-11-18',
    '2026-11-18', // two workouts on one day count twice
    '2026-11-10',
    '2026-11-03',
    '2026-10-28',
    '2026-10-14', // gap: no workout in the week of 19 Oct
  ]

  it('counts this week and this month, and a streak that includes this week', () => {
    expect(summaryStats(dates, '2026-11-20')).toEqual({
      thisWeek: 3,
      thisMonth: 5,
      streakWeeks: 4,
      streakIncludesThisWeek: true,
    })
  })

  it('keeps the streak alive while the current week has no workout yet', () => {
    expect(summaryStats(dates, '2026-11-24')).toEqual({
      thisWeek: 0,
      thisMonth: 5,
      streakWeeks: 4,
      streakIncludesThisWeek: false,
    })
  })

  it('resets the streak once a whole week is missed', () => {
    expect(summaryStats(dates, '2026-12-02').streakWeeks).toBe(0)
  })

  it('ignores workouts dated in the future', () => {
    expect(summaryStats([...dates, '2026-11-21', '2026-11-27'], '2026-11-20')).toMatchObject({
      thisWeek: 3,
      thisMonth: 5,
    })
  })

  it('handles no workouts', () => {
    expect(summaryStats([], '2026-11-20')).toEqual({
      thisWeek: 0,
      thisMonth: 0,
      streakWeeks: 0,
      streakIncludesThisWeek: false,
    })
  })
})
