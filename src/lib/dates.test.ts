import { describe, expect, it } from 'vitest'
import { dayLabel, formatDate, formatMonth, parseISODate, todayISO } from './dates'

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
