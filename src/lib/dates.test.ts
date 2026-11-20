import { describe, expect, it } from 'vitest'
import { formatDate, parseISODate, todayISO } from './dates'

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
