import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { sessionsForBlock } from '../plan/queue'
import { db } from './db'
import {
  getEntryPrefill,
  getPlanOverview,
  getPlanWorkoutInfo,
  latestBodyweightKg,
  startPlanSession,
  swapPlanExercise,
} from './plan'
import { addSet, createExercise, createWorkout, deleteExercise, updateExercise, updateWorkout } from './repo'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

const idOf = async (name: string) => (await db.exercises.where('name').equals(name).first())!.id

async function linksOf(workoutId: number) {
  const links = await db.workoutExercises.where('workoutId').equals(workoutId).sortBy('position')
  const exercises = await db.exercises.bulkGet(links.map((l) => l.exerciseId))
  return links.map((l, i) => ({ ...l, name: exercises[i]?.name }))
}

/** Logs the strength test: squat 100×1, plus optional extras. */
async function logTest(extra?: (workoutId: number) => Promise<void>) {
  const test = await startPlanSession('s1:b1-test', '2026-12-30')
  await addSet(test, await idOf('Back Squat'), 100, 1)
  await extra?.(test)
  return test
}

describe('starting plan sessions', () => {
  it('starting a session creates the workout with its exercises in order', async () => {
    const id = await startPlanSession('s1:b1-w01-A', '2027-01-04')
    expect(await db.workouts.get(id)).toMatchObject({ date: '2027-01-04', planKey: 's1:b1-w01-A' })
    const links = await linksOf(id)
    expect(links.map((l) => l.name)).toEqual([
      'Box Jump',
      'Back Squat',
      'Weighted Pull-up',
      'Neutral-grip DB Bench Press',
      'Single-leg RDL',
      "Farmer's Carry",
    ])
    expect(links.map((l) => l.planSlot)).toEqual(['A.P', 'A.A1', 'A.A2', 'A.B1', 'A.B2', 'A.C'])
    expect(links.map((l) => l.position)).toEqual([0, 1, 2, 3, 4, 5])
  })

  it('gives the hang a time measure and the carry a distance measure', async () => {
    await startPlanSession('s1:b1-w01-B')
    expect((await db.exercises.get(await idOf('Dead Hang')))?.measure).toBe('time')
    expect((await db.exercises.get(await idOf("Farmer's Carry")))?.measure).toBe('distance')
  })

  it('starting twice returns the same workout', async () => {
    const first = await startPlanSession('s1:b1-test')
    expect(await startPlanSession('s1:b1-test')).toBe(first)
    expect(await db.workouts.count()).toBe(1)
  })

  it('recreates a plan exercise the owner deleted', async () => {
    await deleteExercise(await idOf('Back Squat'))
    const id = await startPlanSession('s1:b1-test')
    expect((await linksOf(id))[0].name).toBe('Back Squat')
  })

  it('rejects a key that is not a plan session', async () => {
    await expect(startPlanSession('s1:b1-w13-A')).rejects.toThrow()
  })
})

describe('plan overview', () => {
  it('starts at the strength test with no suggestions', async () => {
    const overview = await getPlanOverview('kg')
    expect(overview.title).toBe('Strength test')
    expect(overview.lines.map((l) => l.name)).toEqual(['Back Squat', 'Weighted Pull-up', 'Trap-bar Deadlift', 'Overhead Press'])
    expect(overview.lines.every((l) => l.suggestion === undefined)).toBe(true)
  })

  it('shows Continue state for a started session with no sets', async () => {
    const id = await startPlanSession('s1:b1-test')
    expect((await getPlanOverview('kg')).state.startedWorkoutId).toBe(id)
  })

  it('logging the test moves the queue and drives week 1 weights', async () => {
    await logTest()
    const overview = await getPlanOverview('kg')
    expect(overview.shortTitle).toBe('Week 1 · A')
    expect(overview.state.doneCount).toBe(1)
    expect(overview.lines.find((l) => l.slotId === 'A.A1')?.suggestion).toBe('~75 kg')
    expect(overview.lines.find((l) => l.slotId === 'A.B1')?.suggestion).toBe('Pick a weight you could do 3 more reps with')
    expect(overview.lines.find((l) => l.slotId === 'A.P')?.suggestion).toBeUndefined()
  })

  it('pull-up suggestion uses bodyweight from the test', async () => {
    await logTest(async (test) => {
      await updateWorkout(test, { bodyweightKg: 80 })
      await addSet(test, await idOf('Weighted Pull-up'), 20, 1)
    })
    expect(await latestBodyweightKg()).toBe(80)
    const overview = await getPlanOverview('kg')
    expect(overview.lines.find((l) => l.slotId === 'A.A2')?.suggestion).toBe('Bodyweight')
  })

  it('a lift missing from the test falls back to reps in reserve', async () => {
    await logTest()
    const overview = await getPlanOverview('kg')
    expect(overview.lines.find((l) => l.slotId === 'A.A2')?.suggestion).toBe('Choose by reps in reserve')
  })

  it('block 2 uses week-12 retests as maxes', async () => {
    const test = await startPlanSession('s1:b1-test')
    const squat = await idOf('Back Squat')
    for (const session of sessionsForBlock(1)) {
      const id =
        session.key === 's1:b1-test'
          ? test
          : await db.workouts.add({ date: '2027-03-01', planKey: session.key, createdAt: 'x' })
      await addSet(id, squat, session.key === 's1:b1-w12-A' ? 120 : 100, 1)
    }
    const done = await getPlanOverview('kg')
    expect(done.state).toMatchObject({ blockComplete: true, next: { key: 's1:b2-w01-A' } })
    expect(done.lines.find((l) => l.slotId === 'A.A1')?.suggestion).toBe('~90 kg')

    const id = await startPlanSession('s1:b2-w01-A', '2027-03-08')
    const info = await getPlanWorkoutInfo(id, 'kg')
    expect(info?.bySlotExercise.get(squat)?.suggestion).toBe('~90 kg')
  })

  it('secondary lifts progress from last week', async () => {
    const w1 = await startPlanSession('s1:b1-w01-A', '2027-01-04')
    const bench = await idOf('Neutral-grip DB Bench Press')
    for (let i = 0; i < 3; i++) await addSet(w1, bench, 24, 5)
    await startPlanSession('s1:b1-w01-B', '2027-01-07')
    const w2 = await startPlanSession('s1:b1-w02-A', '2027-01-11')
    expect((await getPlanWorkoutInfo(w2, 'kg'))?.bySlotExercise.get(bench)?.suggestion).toBe('~26 kg')
  })
})

describe('plan workouts', () => {
  it('describes targets, notes and bodyweight for the test', async () => {
    const id = await startPlanSession('s1:b1-test')
    const info = await getPlanWorkoutInfo(id, 'kg')
    expect(info?.title).toBe('Strength test')
    expect(info?.askBodyweight).toBe(true)
    expect(info?.notes.length).toBeGreaterThan(0)
    expect(info?.bySlotExercise.get(await idOf('Back Squat'))?.target).toContain('heavy single')
  })

  it('returns null for a workout outside the plan', async () => {
    const id = await db.workouts.add({ date: '2027-01-01', createdAt: 'x' })
    expect(await getPlanWorkoutInfo(id, 'kg')).toBeNull()
  })

  it('a swap carries into the next session of that type', async () => {
    const w1 = await startPlanSession('s1:b1-w01-A', '2027-01-04')
    const pulldown = await idOf('Lat Pulldown')
    const info = await getPlanWorkoutInfo(w1, 'kg')
    const slot = info!.bySlotExercise.get(await idOf('Weighted Pull-up'))!
    expect(slot.alternatives.map((a) => a.name)).toEqual(['Lat Pulldown'])
    await swapPlanExercise(w1, 'A.A2', pulldown)
    await addSet(w1, pulldown, 50, 5)
    const w2 = await startPlanSession('s1:b1-w02-A', '2027-01-11')
    expect((await linksOf(w2)).find((l) => l.planSlot === 'A.A2')?.name).toBe('Lat Pulldown')
  })

  it('cannot swap once a set is logged', async () => {
    const w1 = await startPlanSession('s1:b1-w01-A')
    await addSet(w1, await idOf('Weighted Pull-up'), 0, 5)
    await expect(swapPlanExercise(w1, 'A.A2', await idOf('Lat Pulldown'))).rejects.toThrow()
    const info = await getPlanWorkoutInfo(w1, 'kg')
    expect(info?.bySlotExercise.get(await idOf('Weighted Pull-up'))?.canSwap).toBe(false)
  })
})

describe('set prefill in plan workouts', () => {
  it('first set prefills the suggestion and target reps; later sets copy today', async () => {
    await logTest()
    const w1 = await startPlanSession('s1:b1-w01-A', '2027-01-04')
    const squat = await idOf('Back Squat')
    expect(await getEntryPrefill(w1, squat)).toEqual({ weightKg: 75, reps: 5 })
    await addSet(w1, squat, 77.5, 5)
    expect(await getEntryPrefill(w1, squat)).toEqual({ weightKg: 77.5, reps: 5 })
  })

  it('leaves the weight blank but fills reps when there is no suggestion', async () => {
    const w1 = await startPlanSession('s1:b1-w01-A')
    expect(await getEntryPrefill(w1, await idOf('Neutral-grip DB Bench Press'))).toEqual({ weightKg: null, reps: 5 })
  })

  it('prefills the carry distance from the target', async () => {
    const w1 = await startPlanSession('s1:b1-w01-A')
    expect(await getEntryPrefill(w1, await idOf("Farmer's Carry"))).toMatchObject({ distanceM: 30 })
  })
})

describe('review fixes', () => {
  it('continuing an empty session on a later day moves it to that day', async () => {
    const id = await startPlanSession('s1:b1-test', '2027-01-04')
    expect(await startPlanSession('s1:b1-test', '2027-01-07')).toBe(id)
    expect((await db.workouts.get(id))?.date).toBe('2027-01-07')
  })

  it('a session with sets keeps its date when reopened', async () => {
    const id = await logTest()
    await startPlanSession('s1:b1-test', '2027-01-07')
    expect((await db.workouts.get(id))?.date).toBe('2026-12-30')
  })

  it('a renamed plan exercise keeps its plan settings', async () => {
    await logTest(async (test) => {
      await updateWorkout(test, { bodyweightKg: 80 })
      await addSet(test, await idOf('Weighted Pull-up'), 30, 3)
    })
    const w1 = await startPlanSession('s1:b1-w01-A', '2027-01-04')
    const pullUp = await idOf('Weighted Pull-up')
    await updateExercise(pullUp, { name: 'Pull-up (weighted)' })
    // 0.75 × Epley(110 × 3 = 121) − 80 ≈ +10.75, rounded to the 2.5 kg step.
    expect((await getPlanWorkoutInfo(w1, 'kg'))!.bySlotExercise.get(pullUp)?.suggestion).toBe('+10 kg')
  })

  it('tells the workout page each exercise weight step and the pull-up hint', async () => {
    const w1 = await startPlanSession('s1:b1-w01-A')
    const info = (await getPlanWorkoutInfo(w1, 'kg'))!
    expect(info.bySlotExercise.get(await idOf('Neutral-grip DB Bench Press'))?.stepKg).toBe(2)
    expect(info.bySlotExercise.get(await idOf('Back Squat'))?.stepKg).toBe(2.5)
    expect(info.bySlotExercise.get(await idOf('Weighted Pull-up'))?.target).toContain('Log the added weight only')
  })
})

describe('fallback suggestions', () => {
  const bench = () => idOf('Neutral-grip DB Bench Press')
  const benchTip = async (key: string, date: string) => {
    const id = await startPlanSession(key, date)
    return (await getPlanWorkoutInfo(id, 'kg'))!.bySlotExercise.get(await bench())?.suggestion
  }

  it('a secondary lift skips deload weeks when last week is missing', async () => {
    await logTest()
    await addSet(await startPlanSession('s1:b1-w05-A', '2027-02-01'), await bench(), 30, 5)
    await addSet(await startPlanSession('s1:b1-w06-A', '2027-02-08'), await bench(), 20, 5)
    // Week 7 normally copies week 4, which was never done.
    expect(await benchTip('s1:b1-w07-A', '2027-02-15')).toBe('~30 kg')
  })

  it('a secondary lift does not carry weights over from the previous block', async () => {
    await logTest()
    await addSet(await startPlanSession('s1:b1-w11-A', '2027-03-15'), await bench(), 40, 5)
    expect(await benchTip('s1:b2-w02-A', '2027-04-05')).toBe('Pick a weight you could do 3 more reps with')
  })

  it('a main lift without a test uses history from before the block and stays put', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-07T12:00:00'))
    onTestFinished(() => {
      vi.useRealTimers()
    })
    await logTest()
    const trapBar = await idOf('Trap-bar Deadlift')
    await addSet(await createWorkout('2026-12-20'), trapBar, 140, 5)
    const w1 = await startPlanSession('s1:b1-w01-B', '2027-01-07')
    const tip = async () => (await getPlanWorkoutInfo(w1, 'kg'))!.bySlotExercise.get(trapBar)?.suggestion
    // 0.75 × Epley(140 × 5) = 0.75 × 163.3 ≈ 122.5
    expect(await tip()).toBe('~122.5 kg')
    await addSet(w1, trapBar, 200, 5)
    expect(await tip()).toBe('~122.5 kg')
  })
})

describe('existing hang and carry exercises', () => {
  it('leaves an exercise with weight × reps history as it is', async () => {
    const hang = await createExercise('Dead Hang', 'Back')
    await addSet(await createWorkout('2026-12-01'), hang, 0, 45)
    await startPlanSession('s1:b1-w01-B')
    expect((await db.exercises.get(hang))?.measure).toBeUndefined()
  })

  it('switches an unused one to the plan measure', async () => {
    const carry = await createExercise("Farmer's Carry")
    await startPlanSession('s1:b1-w01-A')
    expect((await db.exercises.get(carry))?.measure).toBe('distance')
  })
})
