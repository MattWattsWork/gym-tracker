import { describe, expect, it } from 'vitest'
import { bjjKindLabel, bjjTotals, formatMinutes, parseMinutes, weeklyMinutes } from './bjj'

describe('formatMinutes', () => {
  it('shows minutes, hours, or both', () => {
    expect(formatMinutes(45)).toBe('45 min')
    expect(formatMinutes(60)).toBe('1 h')
    expect(formatMinutes(90)).toBe('1 h 30 min')
    expect(formatMinutes(0)).toBe('0 min')
    expect(formatMinutes(1505)).toBe('25 h 5 min')
  })
})

describe('parseMinutes', () => {
  it('accepts whole minutes from 1 to 600', () => {
    expect(parseMinutes(' 90 ')).toBe(90)
    expect(parseMinutes('600')).toBe(600)
    expect(parseMinutes('0')).toBeNull()
    expect(parseMinutes('601')).toBeNull()
    expect(parseMinutes('1.5')).toBeNull()
    expect(parseMinutes('')).toBeNull()
  })
})

describe('bjjKindLabel', () => {
  it('names each kind', () => {
    expect(bjjKindLabel('open_mat')).toBe('Open mat')
    expect(bjjKindLabel('class')).toBe('Class')
  })
})

// Tuesday 29 Dec 2026; the week starts Monday 28 Dec.
const today = '2026-12-29'
const sessions = [
  { date: '2026-12-28', minutes: 90 },
  { date: '2026-12-29', minutes: 60 },
  { date: '2026-12-24', minutes: 75 }, // last week, this month
  { date: '2026-11-30', minutes: 120 }, // this year
  { date: '2025-12-30', minutes: 60 }, // last year
  { date: '2026-12-31', minutes: 90 }, // future: ignored
]

describe('bjjTotals', () => {
  it('adds up the week, month, year and all time, ignoring future sessions', () => {
    expect(bjjTotals(sessions, today)).toEqual({
      weekMinutes: 150,
      weekSessions: 2,
      monthMinutes: 225,
      yearMinutes: 345,
      allMinutes: 405,
      allSessions: 5,
    })
  })

  it('is all zeros with no sessions', () => {
    expect(bjjTotals([], today).allMinutes).toBe(0)
  })
})

describe('weeklyMinutes', () => {
  it('gives the last N Monday-start weeks, oldest first, including empty weeks', () => {
    expect(weeklyMinutes(sessions, today, 3)).toEqual([
      { weekStart: '2026-12-14', minutes: 0 },
      { weekStart: '2026-12-21', minutes: 75 },
      { weekStart: '2026-12-28', minutes: 150 },
    ])
  })
})
