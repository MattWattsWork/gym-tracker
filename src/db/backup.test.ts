import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createBackupFile, parseBackup } from '../lib/backup'
import { readAllData, replaceAllData } from './backup'
import { db } from './db'
import { addSet, createExercise, createWorkout } from './repo'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('export and import', () => {
  it('restores exactly what was exported, replacing anything added since', async () => {
    const squat = await createExercise('Zercher Squat', 'Legs')
    const workout = await createWorkout('2026-11-18', 'Heavy day')
    await addSet(workout, squat, 100, 5)
    await addSet(workout, squat, 100, 4)
    const exported = await readAllData()

    // Changes made after the backup should disappear on restore.
    const later = await createWorkout('2026-11-19')
    await addSet(later, squat, 105, 5)
    await createExercise('Temporary')

    const parsed = parseBackup(JSON.stringify(createBackupFile(exported)))
    if (!parsed.ok) throw new Error(parsed.errors.join(' '))
    await replaceAllData(parsed.data)

    expect(await readAllData()).toEqual(exported)
  })

  it('keeps new ids above the restored ones', async () => {
    const workout = await createWorkout('2026-11-18')
    const data = await readAllData()
    await db.workouts.clear()
    await replaceAllData(data)

    expect(await createWorkout('2026-11-20')).toBeGreaterThan(workout)
  })
})

describe('restoring plan workouts', () => {
  it('replaceAllData keeps the planKey index usable', async () => {
    const workout = await createWorkout('2027-01-04')
    await db.workouts.update(workout, { planKey: 's1:b1-w01-A' })
    const exported = await readAllData()
    await replaceAllData(exported)
    expect(await db.workouts.where('planKey').equals('s1:b1-w01-A').count()).toBe(1)
  })
})

describe('restoring jiu-jitsu sessions', () => {
  it('exports and restores sessions, and an older backup clears them', async () => {
    await db.bjjSessions.add({ date: '2027-01-05', minutes: 90, kind: 'class', createdAt: 'x' })
    const exported = await readAllData()
    expect(exported.bjjSessions).toHaveLength(1)
    await db.bjjSessions.clear()
    await replaceAllData(exported)
    expect(await db.bjjSessions.count()).toBe(1)
    await replaceAllData({ ...exported, bjjSessions: undefined })
    expect(await db.bjjSessions.count()).toBe(0)
  })
})
