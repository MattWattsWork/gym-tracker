import { describe, expect, it } from 'vitest'
import { chartPoints, exerciseOverview, sessionSeries } from './progress'

describe('chartPoints', () => {
  const series = sessionSeries([
    { id: 1, workoutId: 1, date: '2026-11-01', setNumber: 1, weightKg: 60, reps: 8 },
    { id: 2, workoutId: 1, date: '2026-11-01', setNumber: 2, weightKg: 65, reps: 5 },
    { id: 3, workoutId: 2, date: '2026-11-03', setNumber: 1, weightKg: 62.5, reps: 8 },
    { id: 4, workoutId: 3, date: '2026-11-05', setNumber: 1, weightKg: 70, reps: 3 },
  ])

  it('plots the top set and marks sessions that beat every earlier one', () => {
    const points = chartPoints(series, 'top', 'kg')
    expect(points.map((p) => [p.value, p.best])).toEqual([
      [65, false],
      [62.5, false],
      [70, true],
    ])
    expect(points[0].time).toBe(new Date(2026, 10, 1).getTime())
  })

  it('plots estimated 1RM to one decimal', () => {
    expect(chartPoints(series, 'e1rm', 'kg').map((p) => [p.value, p.best])).toEqual([
      [76, false],
      [79.2, true],
      [77, false],
    ])
  })

  it('plots volume as whole numbers and converts units', () => {
    expect(chartPoints(series, 'volume', 'kg').map((p) => p.value)).toEqual([805, 500, 210])
    expect(chartPoints(series, 'top', 'lb').at(-1)!.value).toBe(154.3)
  })
})

describe('exerciseOverview', () => {
  it('lists exercises with sets, most recently trained first', () => {
    const overview = exerciseOverview({
      exercises: [
        { id: 1, name: 'Bench Press', muscleGroup: 'Chest' },
        { id: 2, name: 'Pull-up' },
        { id: 3, name: 'Never Done' },
      ],
      workouts: [
        { id: 10, date: '2026-11-01' },
        { id: 11, date: '2026-11-08' },
      ],
      sets: [
        { workoutId: 10, exerciseId: 1, weightKg: 60, reps: 10 },
        { workoutId: 11, exerciseId: 1, weightKg: 70, reps: 3 },
        { workoutId: 10, exerciseId: 2, weightKg: 0, reps: 8 },
      ],
    })
    expect(overview).toEqual([
      { id: 1, name: 'Bench Press', muscleGroup: 'Chest', sessions: 2, lastDate: '2026-11-08', bestE1rm: 80, bestSeconds: 0, bestMetres: 0 },
      { id: 2, name: 'Pull-up', sessions: 1, lastDate: '2026-11-01', bestE1rm: 0, bestSeconds: 0, bestMetres: 0 },
    ])
  })
})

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

describe('holds and carries', () => {
  const hang = (workoutId: number, date: string, setNumber: number, durationSec: number) => ({
    ...set(workoutId, date, setNumber, 0, 1),
    durationSec,
  })

  it('tracks best seconds per session', () => {
    const series = sessionSeries([hang(1, '2027-01-07', 1, 40), hang(1, '2027-01-07', 2, 52), hang(2, '2027-01-14', 1, 60)])
    expect(series.map((p) => p.bestSeconds)).toEqual([52, 60])
    expect(chartPoints(series, 'seconds', 'kg').map((p) => [p.value, p.best])).toEqual([
      [52, false],
      [60, true],
    ])
  })

  it('tracks best metres per session', () => {
    const series = sessionSeries([{ ...set(1, '2027-01-04', 1, 32, 1), distanceM: 40 }])
    expect(series[0].bestMetres).toBe(40)
    expect(series[0].bestSeconds).toBe(0)
  })

  it('shows best hold and distance in the overview', () => {
    const overview = exerciseOverview({
      exercises: [
        { id: 1, name: 'Dead Hang' },
        { id: 2, name: "Farmer's Carry" },
      ],
      workouts: [{ id: 10, date: '2027-01-07' }],
      sets: [
        { workoutId: 10, exerciseId: 1, weightKg: 0, reps: 1, durationSec: 55 },
        { workoutId: 10, exerciseId: 2, weightKg: 32, reps: 1, distanceM: 40 },
      ],
    })
    expect(overview.find((r) => r.id === 1)).toMatchObject({ bestSeconds: 55, bestE1rm: 0 })
    expect(overview.find((r) => r.id === 2)).toMatchObject({ bestMetres: 40, bestE1rm: 0 })
  })
})
