import { describe, expect, it } from 'vitest'
import {
  compactSets,
  filterByExercise,
  groupByMonth,
  summariseWorkouts,
  topExercises,
  type HistoryInput,
} from './history'

const input: HistoryInput = {
  exercises: [
    { id: 1, name: 'Bench Press' },
    { id: 2, name: 'Back Squat' },
    { id: 3, name: 'Incline Bench Press' },
    { id: 4, name: 'Pull-up' },
  ],
  workouts: [
    { id: 1, date: '2026-10-30', notes: 'Old' },
    { id: 2, date: '2026-11-13' },
    { id: 3, date: '2026-11-20' },
    { id: 4, date: '2026-11-20' },
    { id: 5, date: '2026-11-18' },
  ],
  links: [
    { workoutId: 1, exerciseId: 2, position: 0 },
    { workoutId: 2, exerciseId: 1, position: 1 },
    { workoutId: 2, exerciseId: 2, position: 0 },
    { workoutId: 3, exerciseId: 3, position: 0 },
    { workoutId: 4, exerciseId: 1, position: 0 },
  ],
  sets: [
    { workoutId: 1, exerciseId: 2, setNumber: 1, weightKg: 100, reps: 5 },
    { workoutId: 1, exerciseId: 2, setNumber: 2, weightKg: 100, reps: 5 },
    { workoutId: 2, exerciseId: 1, setNumber: 1, weightKg: 60, reps: 8 },
    { workoutId: 2, exerciseId: 1, setNumber: 2, weightKg: 60, reps: 7 },
    { workoutId: 2, exerciseId: 2, setNumber: 1, weightKg: 100, reps: 5 },
    { workoutId: 3, exerciseId: 3, setNumber: 1, weightKg: 40, reps: 10 },
    { workoutId: 4, exerciseId: 1, setNumber: 2, weightKg: 62.5, reps: 6 },
    { workoutId: 4, exerciseId: 1, setNumber: 1, weightKg: 62.5, reps: 8 },
    // Pull-up has sets in workout 4 but no link row (e.g. from an import).
    { workoutId: 4, exerciseId: 4, setNumber: 1, weightKg: 0, reps: 10 },
  ],
}

const summaries = summariseWorkouts(input)
const byId = (id: number) => summaries.find((s) => s.id === id)!

describe('summariseWorkouts', () => {
  it('lists workouts newest first, later-created first on the same day', () => {
    expect(summaries.map((s) => s.id)).toEqual([4, 3, 5, 2, 1])
  })

  it('orders exercises by their position in the workout', () => {
    expect(byId(2).exercises.map((e) => e.name)).toEqual(['Back Squat', 'Bench Press'])
  })

  it('includes exercises that have sets but no link, after the linked ones', () => {
    expect(byId(4).exercises.map((e) => e.name)).toEqual(['Bench Press', 'Pull-up'])
  })

  it('sorts sets by set number and counts them', () => {
    expect(byId(4).exercises[0].sets).toEqual([
      { weightKg: 62.5, reps: 8 },
      { weightKg: 62.5, reps: 6 },
    ])
    expect(byId(4).totalSets).toBe(3)
    expect(byId(2).totalSets).toBe(3)
  })

  it('keeps empty workouts and notes', () => {
    expect(byId(5)).toMatchObject({ exercises: [], totalSets: 0 })
    expect(byId(1).notes).toBe('Old')
  })
})

describe('filterByExercise', () => {
  it('keeps workouts with a matching exercise, ignoring case, and lists the matches', () => {
    const result = filterByExercise(summaries, 'bench')
    expect(result.map((s) => s.id)).toEqual([4, 3, 2])
    expect(result[0].matches.map((e) => e.name)).toEqual(['Bench Press'])
    expect(result[1].matches.map((e) => e.name)).toEqual(['Incline Bench Press'])
  })

  it('matches a full name', () => {
    expect(filterByExercise(summaries, 'BACK SQUAT').map((s) => s.id)).toEqual([2, 1])
  })

  it('returns every workout, with no matches, for a blank query', () => {
    const result = filterByExercise(summaries, '  ')
    expect(result).toHaveLength(5)
    expect(result.every((s) => s.matches.length === 0)).toBe(true)
  })
})

describe('groupByMonth', () => {
  it('groups newest month first with readable labels', () => {
    const groups = groupByMonth(summaries)
    expect(groups.map((g) => [g.key, g.label, g.workouts.map((w) => w.id)])).toEqual([
      ['2026-11', 'November 2026', [4, 3, 5, 2]],
      ['2026-10', 'October 2026', [1]],
    ])
  })
})

describe('topExercises', () => {
  it('ranks by number of workouts with sets, then by name', () => {
    expect(topExercises(summaries, 3)).toEqual([
      { id: 2, name: 'Back Squat', count: 2 },
      { id: 1, name: 'Bench Press', count: 2 },
      { id: 3, name: 'Incline Bench Press', count: 1 },
    ])
  })
})

describe('compactSets', () => {
  it('lists weight×reps with the unit once', () => {
    expect(
      compactSets(
        [
          { weightKg: 62.5, reps: 8 },
          { weightKg: 60, reps: 7 },
        ],
        'kg',
      ),
    ).toBe('62.5×8, 60×7 kg')
    expect(compactSets([{ weightKg: 100, reps: 5 }], 'lb')).toBe('220.5×5 lb')
  })

  it('shows bodyweight sets as BW and drops the unit when every set is bodyweight', () => {
    expect(compactSets([{ weightKg: 0, reps: 12 }], 'kg')).toBe('BW×12')
    expect(
      compactSets(
        [
          { weightKg: 0, reps: 10 },
          { weightKg: 10, reps: 8 },
        ],
        'kg',
      ),
    ).toBe('BW×10, 10×8 kg')
  })

  it('returns an empty string for no sets', () => {
    expect(compactSets([], 'kg')).toBe('')
  })
})

describe('compactSets with time and distance sets', () => {
  it('compacts time and distance sets', () => {
    const hang = [
      { weightKg: 0, reps: 1, durationSec: 45 },
      { weightKg: 0, reps: 1, durationSec: 50 },
    ]
    expect(compactSets(hang, 'kg')).toBe('45s, 50s')
    const carry = [
      { weightKg: 32, reps: 1, distanceM: 40 },
      { weightKg: 32, reps: 1, distanceM: 40 },
    ]
    expect(compactSets(carry, 'kg')).toBe('40m×32, 40m×32 kg')
  })
})

describe('plan workouts and measured sets in history', () => {
  const planInput: HistoryInput = {
    exercises: [{ id: 1, name: 'Dead Hang' }],
    workouts: [
      { id: 1, date: '2027-01-07', planKey: 's1:b1-w01-B' },
      { id: 2, date: '2027-01-09' },
    ],
    links: [{ workoutId: 1, exerciseId: 1, position: 0 }],
    sets: [{ workoutId: 1, exerciseId: 1, setNumber: 1, weightKg: 0, reps: 1, durationSec: 45 }],
  }

  it('labels plan workouts', () => {
    const [outside, plan] = summariseWorkouts(planInput)
    expect(plan.planLabel).toBe('Week 1 · B')
    expect(outside.planLabel).toBeUndefined()
  })

  it('keeps seconds and metres on summarised sets', () => {
    const [, plan] = summariseWorkouts(planInput)
    expect(plan.exercises[0].sets[0]).toEqual({ weightKg: 0, reps: 1, durationSec: 45 })
  })
})

describe('plan labels across blocks', () => {
  it('adds the block number from block 2 on', () => {
    const [b2, b1] = summariseWorkouts({
      exercises: [],
      links: [],
      sets: [],
      workouts: [
        { id: 1, date: '2027-01-07', planKey: 's1:b1-w01-B' },
        { id: 2, date: '2027-04-07', planKey: 's1:b2-w01-B' },
      ],
    })
    expect(b1.planLabel).toBe('Week 1 · B')
    expect(b2.planLabel).toBe('Block 2 · Week 1 · B')
  })
})
