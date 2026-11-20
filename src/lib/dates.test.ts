import { describe, expect, it } from 'vitest'
import { dayLabel, daysBetween, formatDate, formatMonth, parseISODate, relativeDays, todayISO } from './dates'

describe('daysBetween / relativeDays', () => {
  it('counts calendar days, unaffected by clock changes', () => {
    expect(daysBetween('2026-11-13', '2026-11-20')).toBe(7)
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2) // UK clocks go back on 25 Oct
  })

  it('describes how long ago a date was', () => {
    expect(relativeDays('2026-11-20', '2026-11-20')).toBe('today')
    expect(relativeDays('2026-11-19', '2026-11-20')).toBe('yesterday')
    expect(relativeDays('2026-11-13', '2026-11-20')).toBe('7 days ago')
  })
})

describe('dayLabel', () => {
  it('says Today and Yesterday, including across a month boundary', () => {
    expect(dayLabel('2026-11-20', '2026-11-20')).toBe('Today')
    expect(dayLabel('2026-11-19', '2026-11-20')).toBe('Yesterday')
    expect(dayLabel('2026-10-31', '2026-11-01')).toBe('Yesterday')
  })

  it('falls back to the full date', () => {
    expect(dayLabel('2026-11-13', '2026-11-20')).toBe('Fri 13 Nov 2026')
  })
})

describe('formatMonth', () => {
  it('names the month and year', () => {
    expect(formatMonth('2026-11')).toBe('November 2026')
  })
})

describe('dates', () => {
  it('formats today as a local YYYY-MM-DD string', () => {
    expect(todayISO(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05')
  })

  it('parses YYYY-MM-DD as a local date, not UTC', () => {
    const d = parseISODate('2026-11-20')
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 10, 20])
  })

  it('formats a date for display', () => {
    expect(formatDate('2026-11-20')).toBe('Fri 20 Nov 2026')
  })
})
