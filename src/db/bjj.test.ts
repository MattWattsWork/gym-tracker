import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addBjjSession, deleteBjjSession, updateBjjSession } from './bjj'
import { db } from './db'
import { clearSampleData, loadSampleData } from './sample'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('jiu-jitsu sessions', () => {
  it('adds, edits and deletes a session', async () => {
    const id = await addBjjSession({ date: '2026-12-29', minutes: 90, kind: 'class', notes: ' Guard passing ' })
    expect(await db.bjjSessions.get(id)).toMatchObject({ date: '2026-12-29', minutes: 90, kind: 'class', notes: 'Guard passing' })

    await updateBjjSession(id, { minutes: 60, kind: 'open_mat', notes: '' })
    const edited = await db.bjjSessions.get(id)
    expect(edited).toMatchObject({ minutes: 60, kind: 'open_mat' })
    expect(edited?.notes).toBeUndefined()

    await deleteBjjSession(id)
    expect(await db.bjjSessions.count()).toBe(0)
  })

  it('rejects impossible durations and dates', async () => {
    await expect(addBjjSession({ date: '2026-12-29', minutes: 0, kind: 'class' })).rejects.toThrow()
    await expect(addBjjSession({ date: '2026-12-29', minutes: 601, kind: 'class' })).rejects.toThrow()
    await expect(addBjjSession({ date: 'yesterday', minutes: 60, kind: 'class' })).rejects.toThrow()
    expect(await db.bjjSessions.count()).toBe(0)
  })

  it('sample data adds jiu-jitsu sessions and clearing removes only those', async () => {
    const mine = await addBjjSession({ date: '2026-12-29', minutes: 60, kind: 'class' })
    await loadSampleData('2026-12-29')
    expect(await db.bjjSessions.filter((s) => s.isSample === true).count()).toBeGreaterThan(10)
    await clearSampleData()
    expect(await db.bjjSessions.toArray()).toEqual([expect.objectContaining({ id: mine })])
  })
})
