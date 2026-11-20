import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { parseISODate } from '../lib/dates'
import { db } from './db'
import { addSet, createWorkout, getSetPrs } from './repo'
import { buildSampleSessions, clearSampleData, hasSampleData, loadSampleData } from './sample'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

const exerciseId = async (name: string) => (await db.exercises.where('name').equals(name).first())!.id

describe('buildSampleSessions', () => {
  const sessions = buildSampleSessions('2026-11-20')

  it('covers ten weeks of Monday, Wednesday and Friday sessions before today', () => {
    expect(sessions).toHaveLength(32)
    expect(sessions[0].date).toBe('2026-09-07')
    expect(sessions.at(-1)!.date).toBe('2026-11-18')
    expect(sessions.every((s) => [1, 3, 5].includes(parseISODate(s.date).getDay()))).toBe(true)
  })

  it('alternates two workouts and adds weight over time', () => {
    expect(sessions[0].exercises.map((e) => e.name)).toEqual(['Back Squat', 'Bench Press', 'Barbell Row'])
    expect(sessions[1].exercises.map((e) => e.name)).toEqual(['Deadlift', 'Overhead Press', 'Pull-up'])
    const squat = (i: number) => sessions[i].exercises[0].sets[0][0]
    expect(squat(2)).toBeGreaterThan(squat(0))
  })
})

describe('loadSampleData / clearSampleData', () => {
  it('adds flagged sample workouts once', async () => {
    expect(await loadSampleData('2026-11-20')).toBe(32)
    expect(await hasSampleData()).toBe(true)
    expect(await loadSampleData('2026-11-20')).toBe(0)
    expect(await db.workouts.filter((w) => w.isSample === true).count()).toBe(32)
  })

  it('recreates a starter exercise the user deleted', async () => {
    await db.exercises.where('name').equals('Deadlift').delete()
    await loadSampleData('2026-11-20')
    expect(await db.exercises.where('name').equals('Deadlift').count()).toBe(1)
  })

  it('clears only sample workouts and their sets', async () => {
    const bench = await exerciseId('Bench Press')
    const real = await createWorkout('2026-11-19')
    await addSet(real, bench, 70, 5)
    await loadSampleData('2026-11-20')

    expect(await clearSampleData()).toBe(32)

    expect(await hasSampleData()).toBe(false)
    expect(await db.workouts.count()).toBe(1)
    expect(await db.sets.count()).toBe(1)
    expect(await db.workoutExercises.count()).toBe(1)
    expect(await db.exercises.where('name').equals('Bench Press').count()).toBe(1)
  })
})

describe('getSetPrs', () => {
  it('reports the PRs a set achieved', async () => {
    const bench = await exerciseId('Bench Press')
    const first = await createWorkout('2026-11-10')
    await addSet(first, bench, 60, 5)
    const second = await createWorkout('2026-11-17')
    const heavier = await addSet(second, bench, 62.5, 5)
    const repeat = await addSet(second, bench, 62.5, 5)

    expect(await getSetPrs(heavier)).toEqual(['weight', 'e1rm'])
    expect(await getSetPrs(repeat)).toEqual([])
  })
})
