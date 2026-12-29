import { describe, expect, it } from 'vitest'
import { prefillForSet, previousSessionSets, type SessionSet } from './prefill'

const s = (
  workoutId: number,
  workoutDate: string,
  setNumber: number,
  weightKg: number,
  reps: number,
): SessionSet => ({ workoutId, workoutDate, setNumber, weightKg, reps })

describe('previousSessionSets', () => {
  it('returns the sets of the latest earlier workout, sorted by set number', () => {
    const sets = [
      s(1, '2026-11-01', 1, 60, 8),
      s(2, '2026-11-05', 2, 62.5, 6),
      s(2, '2026-11-05', 1, 62.5, 8),
      s(3, '2026-11-08', 1, 65, 5), // current workout
      s(4, '2026-11-10', 1, 70, 5), // later workout
    ]
    const result = previousSessionSets(sets, { id: 3, date: '2026-11-08' })
    expect(result.map((x) => [x.workoutId, x.setNumber])).toEqual([
      [2, 1],
      [2, 2],
    ])
  })

  it('counts an earlier-created workout on the same date as previous', () => {
    const sets = [s(5, '2026-11-08', 1, 50, 10)]
    expect(previousSessionSets(sets, { id: 6, date: '2026-11-08' })).toHaveLength(1)
    expect(previousSessionSets(sets, { id: 4, date: '2026-11-08' })).toHaveLength(0)
  })

  it('returns nothing when there is no earlier session', () => {
    expect(previousSessionSets([s(3, '2026-11-08', 1, 65, 5)], { id: 3, date: '2026-11-08' })).toEqual(
      [],
    )
    expect(previousSessionSets([], { id: 1, date: '2026-11-08' })).toEqual([])
  })
})

describe('prefillForSet', () => {
  const previous = [
    { weightKg: 60, reps: 8 },
    { weightKg: 60, reps: 7 },
    { weightKg: 55, reps: 10 },
  ]

  it('uses the same set number from last session', () => {
    expect(prefillForSet(1, [], previous)).toEqual({ weightKg: 60, reps: 8 })
    expect(prefillForSet(2, [{ weightKg: 62.5, reps: 8 }], previous)).toEqual({
      weightKg: 60,
      reps: 7,
    })
  })

  it('falls back to the last set logged today when last session had fewer sets', () => {
    const today = [
      { weightKg: 62.5, reps: 8 },
      { weightKg: 62.5, reps: 7 },
      { weightKg: 62.5, reps: 6 },
    ]
    expect(prefillForSet(4, today, previous)).toEqual({ weightKg: 62.5, reps: 6 })
  })

  it('falls back to the last set logged today when there is no history', () => {
    expect(prefillForSet(2, [{ weightKg: 40, reps: 12 }], [])).toEqual({ weightKg: 40, reps: 12 })
  })

  it('returns null with no history and nothing logged today', () => {
    expect(prefillForSet(1, [], [])).toBeNull()
  })

  it('returns a copy, not the original object', () => {
    const result = prefillForSet(1, [], previous)
    expect(result).not.toBe(previous[0])
  })
})

describe('prefillForSet with time and distance sets', () => {
  it('carries seconds and metres from the source set', () => {
    const previous = [{ ...s(1, '2026-12-20', 1, 0, 1), durationSec: 45 }]
    expect(prefillForSet(1, [], previous)).toEqual({ weightKg: 0, reps: 1, durationSec: 45 })
    const today = [{ ...s(2, '2026-12-27', 1, 32, 1), distanceM: 40 }]
    expect(prefillForSet(2, today, [])).toEqual({ weightKg: 32, reps: 1, distanceM: 40 })
  })
})
