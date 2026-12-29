import { parseISODate, todayISO } from '../lib/dates'
import { weekStart } from '../lib/stats'
import { db } from './db'
import { createExercise } from './repo'
import { STARTER_EXERCISES } from './starterExercises'

type SampleSet = [weightKg: number, reps: number]

export interface SampleSession {
  date: string
  exercises: Array<{ name: string; sets: SampleSet[] }>
}

const SAMPLE_WEEKS = 10
const SAMPLE_NOTE = 'Sample workout'

const sets = (count: number, weightKg: number, reps: number): SampleSet[] =>
  Array.from({ length: count }, () => [weightKg, reps])

/**
 * A believable beginner programme: Monday/Wednesday/Friday for the ten weeks before this one,
 * plus this week up to yesterday. Workouts alternate A and B, adding a little weight each time,
 * with the odd missed rep so the charts and rep records have something to show.
 */
export function buildSampleSessions(today: string = todayISO()): SampleSession[] {
  const monday = parseISODate(weekStart(today))
  const dates: string[] = []
  for (
    let day = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - SAMPLE_WEEKS * 7);
    todayISO(day) < today;
    day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)
  ) {
    if ([1, 3, 5].includes(day.getDay())) dates.push(todayISO(day))
  }

  return dates.map((date, index) => {
    const n = Math.floor(index / 2) // how many times this workout has been done before
    if (index % 2 === 0) {
      const bench = 60 + 1.25 * n
      return {
        date,
        exercises: [
          { name: 'Back Squat', sets: sets(3, 80 + 2.5 * n, 5) },
          { name: 'Bench Press', sets: [...sets(2, bench, 5), [bench, n % 4 === 3 ? 4 : 5]] },
          { name: 'Barbell Row', sets: sets(3, 50 + 1.25 * n, 8) },
        ],
      }
    }
    const press = 35 + 1.25 * n
    const pullUps = 6 + Math.floor(n / 2)
    return {
      date,
      exercises: [
        { name: 'Deadlift', sets: sets(1, 100 + 5 * n, 5) },
        { name: 'Overhead Press', sets: [...sets(2, press, 5), [press, n % 3 === 2 ? 4 : 5]] },
        { name: 'Pull-up', sets: [[0, pullUps], ...sets(2, 0, pullUps - 1)] },
      ],
    }
  })
}

export async function hasSampleData(): Promise<boolean> {
  return (await db.workouts.filter((w) => w.isSample === true).count()) > 0
}

async function ensureExercise(name: string): Promise<number> {
  const key = name.toLowerCase()
  const existing = await db.exercises.filter((e) => e.name.toLowerCase() === key).first()
  if (existing) return existing.id
  return createExercise(name, STARTER_EXERCISES.find((e) => e.name === name)?.muscleGroup)
}

/** Adds the sample workouts. Returns how many were added (0 if they are already there). */
export async function loadSampleData(today: string = todayISO()): Promise<number> {
  if (await hasSampleData()) return 0
  const sessions = buildSampleSessions(today)

  const ids = new Map<string, number>()
  for (const name of new Set(sessions.flatMap((s) => s.exercises.map((e) => e.name)))) {
    ids.set(name, await ensureExercise(name))
  }

  const createdAt = new Date().toISOString()
  await db.transaction('rw', db.workouts, db.workoutExercises, db.sets, async () => {
    for (const session of sessions) {
      const workoutId = await db.workouts.add({
        date: session.date,
        notes: SAMPLE_NOTE,
        isSample: true,
        createdAt,
      })
      await db.workoutExercises.bulkAdd(
        session.exercises.map((e, position) => ({ workoutId, exerciseId: ids.get(e.name)!, position })),
      )
      await db.sets.bulkAdd(
        session.exercises.flatMap((e) =>
          e.sets.map(([weightKg, reps], i) => ({
            workoutId,
            exerciseId: ids.get(e.name)!,
            setNumber: i + 1,
            weightKg,
            reps,
            createdAt,
          })),
        ),
      )
    }
  })
  await db.bjjSessions.bulkAdd(buildSampleBjj(today).map((s) => ({ ...s, isSample: true, createdAt })))
  return sessions.length
}

/** Tuesday and Thursday classes over the same weeks, plus an open mat most Saturdays. */
export function buildSampleBjj(today: string = todayISO()) {
  const monday = parseISODate(weekStart(today))
  const sessions: Array<{ date: string; minutes: number; kind: 'class' | 'open_mat' }> = []
  for (
    let day = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - SAMPLE_WEEKS * 7), i = 0;
    todayISO(day) < today;
    day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1), i++
  ) {
    const date = todayISO(day)
    if (day.getDay() === 2 || day.getDay() === 4) sessions.push({ date, minutes: i % 9 === 0 ? 60 : 90, kind: 'class' })
    if (day.getDay() === 6 && i % 3 !== 2) sessions.push({ date, minutes: 75, kind: 'open_mat' })
  }
  return sessions
}

/** Deletes sample workouts and their sets only. Returns how many workouts were removed. */
export async function clearSampleData(): Promise<number> {
  return db.transaction('rw', db.workouts, db.workoutExercises, db.sets, db.bjjSessions, async () => {
    await db.bjjSessions.filter((s) => s.isSample === true).delete()
    const ids = await db.workouts.filter((w) => w.isSample === true).primaryKeys()
    if (ids.length === 0) return 0
    await db.sets.where('workoutId').anyOf(ids).delete()
    await db.workoutExercises.where('workoutId').anyOf(ids).delete()
    await db.workouts.bulkDelete(ids)
    return ids.length
  })
}
