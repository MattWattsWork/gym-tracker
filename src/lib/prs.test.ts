import { describe, expect, it } from 'vitest'
import { describePr, detectPrs, exerciseRecords, type HistorySet } from './prs'

const h = (
  id: number,
  workoutId: number,
  date: string,
  setNumber: number,
  weightKg: number,
  reps: number,
): HistorySet => ({ id, workoutId, date, setNumber, weightKg, reps })

// Workout 3 is dated between workouts 1 and 2, so date order differs from id order.
const bench: HistorySet[] = [
  h(4, 2, '2026-11-05', 1, 65, 6),
  h(5, 2, '2026-11-05', 2, 70, 3),
  h(6, 2, '2026-11-05', 3, 60, 8),
  h(1, 1, '2026-11-01', 1, 60, 8),
  h(2, 1, '2026-11-01', 2, 60, 8),
  h(3, 1, '2026-11-01', 3, 65, 5),
  h(7, 3, '2026-11-03', 1, 62.5, 8),
]

describe('detectPrs', () => {
  const prs = detectPrs(bench)

  it('treats the first session as the baseline, with no PRs', () => {
    expect(prs.get(1)).toBeUndefined()
    expect(prs.get(2)).toBeUndefined()
    expect(prs.get(3)).toBeUndefined()
  })

  it('compares in date order, not id order', () => {
    // 62.5×8 (est. 79.2) on 3 Nov beats 60×8 (est. 76) from 1 Nov.
    expect(prs.get(7)).toEqual(['e1rm'])
  })

  it('flags more reps at a weight lifted before', () => {
    // 65×6 beats 65×5, but its est. 78 no longer beats 3 Nov's 79.2.
    expect(prs.get(4)).toEqual(['reps'])
  })

  it('flags a heavier weight, but not reps at a new weight', () => {
    expect(prs.get(5)).toEqual(['weight'])
  })

  it('does not flag a tie', () => {
    expect(prs.get(6)).toBeUndefined()
  })

  it('counts bodyweight sets for rep PRs only', () => {
    const pullUps = detectPrs([
      h(1, 1, '2026-11-01', 1, 0, 10),
      h(2, 2, '2026-11-05', 1, 0, 12),
      h(3, 2, '2026-11-05', 2, 0, 12),
    ])
    expect(pullUps.get(2)).toEqual(['reps'])
    expect(pullUps.get(3)).toBeUndefined()
  })

  it('flags several kinds at once', () => {
    const result = detectPrs([h(1, 1, '2026-11-01', 1, 60, 5), h(2, 2, '2026-11-08', 1, 62.5, 5)])
    expect(result.get(2)).toEqual(['weight', 'e1rm'])
  })
})

describe('exerciseRecords', () => {
  it('finds the heaviest set, best estimate and best reps at each weight', () => {
    const records = exerciseRecords(bench)
    expect(records.heaviest).toEqual({ weightKg: 70, reps: 3, date: '2026-11-05' })
    expect(records.bestE1rm?.date).toBe('2026-11-03')
    expect(records.bestE1rm?.value).toBeCloseTo(79.167, 3)
    expect(records.repsByWeight).toEqual([
      { weightKg: 70, reps: 3, date: '2026-11-05' },
      { weightKg: 65, reps: 6, date: '2026-11-05' },
      { weightKg: 62.5, reps: 8, date: '2026-11-03' },
      { weightKg: 60, reps: 8, date: '2026-11-01' },
    ])
  })

  it('leaves weight records empty for bodyweight-only exercises', () => {
    const records = exerciseRecords([h(1, 1, '2026-11-01', 1, 0, 10), h(2, 2, '2026-11-02', 1, 0, 12)])
    expect(records.heaviest).toBeUndefined()
    expect(records.bestE1rm).toBeUndefined()
    expect(records.repsByWeight).toEqual([{ weightKg: 0, reps: 12, date: '2026-11-02' }])
  })

  it('handles no sets', () => {
    expect(exerciseRecords([])).toEqual({ repsByWeight: [] })
  })
})

describe('describePr', () => {
  it('describes each kind of PR', () => {
    expect(describePr('weight', { weightKg: 70, reps: 3 }, 'kg')).toBe('Heaviest weight · 70 kg')
    expect(describePr('e1rm', { weightKg: 62.5, reps: 8 }, 'kg')).toBe('Best est. 1RM · 79 kg')
    expect(describePr('reps', { weightKg: 65, reps: 6 }, 'kg')).toBe('Most reps at 65 kg · 6')
    expect(describePr('reps', { weightKg: 0, reps: 12 }, 'kg')).toBe('Most reps at bodyweight · 12')
  })
})
