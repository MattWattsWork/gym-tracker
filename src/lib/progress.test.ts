import { describe, expect, it } from 'vitest'
import { sessionSeries } from './progress'

const set = (workoutId: number, date: string, setNumber: number, weightKg: number, reps: number) => ({
  id: workoutId * 10 + setNumber,
  workoutId,
  date,
  setNumber,
  weightKg,
  reps,
})

describe('sessionSeries', () => {
  const series = sessionSeries([
    set(2, '2026-11-05', 1, 65, 6),
    set(2, '2026-11-05', 2, 70, 3),
    set(2, '2026-11-05', 3, 60, 8),
    set(1, '2026-11-01', 1, 60, 8),
    set(1, '2026-11-01', 2, 60, 8),
    set(1, '2026-11-01', 3, 65, 5),
    set(3, '2026-11-03', 1, 62.5, 8),
  ])

  it('gives one point per workout in date order', () => {
    expect(series.map((p) => [p.workoutId, p.date])).toEqual([
      [1, '2026-11-01'],
      [3, '2026-11-03'],
      [2, '2026-11-05'],
    ])
  })

  it('records the top set, best estimate, volume and total reps of each session', () => {
    expect(series[0].topSet).toEqual({ weightKg: 65, reps: 5 })
    expect(series[0].bestE1rm).toBeCloseTo(76, 6)
    expect(series[0].volume).toBe(1285)
    expect(series[0].totalReps).toBe(21)

    expect(series[2].topSet).toEqual({ weightKg: 70, reps: 3 })
    expect(series[2].bestE1rm).toBeCloseTo(78, 6)
    expect(series[2].volume).toBe(1080)
  })

  it('returns nothing for no sets', () => {
    expect(sessionSeries([])).toEqual([])
  })
})
