import { describe, expect, it } from 'vitest'
import { PLAN_EXERCISES, SESSION_SLOTS, slotById } from './strengthPlan'
import { targetFor } from './targets'

const slot = (id: string) => slotById(id)!

describe('targetFor', () => {
  it('week 1 main lift is 4×5 at 75% with 3 in reserve', () => {
    const target = targetFor(slot('A.A1'), 1)
    expect(target).toMatchObject({ sets: 4, reps: 5, pct: 0.75, kind: 'normal' })
    expect(target.text).toContain('4 × 5')
    expect(target.text).toContain('75%')
    expect(target.text).toContain('3 in reserve')
  })

  it('week 6 is a deload for every role', () => {
    expect(targetFor(slot('A.A1'), 6)).toMatchObject({ kind: 'deload', pct: 0.7, sets: 3, reps: 3 })
    expect(targetFor(slot('A.B1'), 6)).toMatchObject({ kind: 'deload', sets: 2, reps: 5 })
    expect(targetFor(slot('A.P'), 6)).toMatchObject({ kind: 'deload', sets: 2, reps: 3 })
    expect(targetFor(slot('B.C2'), 6)).toMatchObject({ kind: 'deload', sets: 2 })
  })

  it('week 12 retests main lifts and deloads the rest', () => {
    expect(targetFor(slot('A.A1'), 12).kind).toBe('test')
    expect(targetFor(slot('B.A2'), 12).kind).toBe('test')
    expect(targetFor(slot('A.B1'), 12)).toMatchObject({ kind: 'deload', sets: 2 })
  })

  it('week 11 main lift uses the lower end of 2–3 reps', () => {
    expect(targetFor(slot('B.A1'), 11)).toMatchObject({ reps: 2, pct: 0.9, sets: 4 })
  })

  it('the test session targets a heavy single or rep max', () => {
    const target = targetFor(slot('T.1'), 0)
    expect(target.kind).toBe('test')
    expect(target.reps).toBeUndefined()
  })

  it('gives the carry a distance and the hang no reps', () => {
    expect(targetFor(slot('A.C'), 3)).toMatchObject({ sets: 3, distanceM: 30 })
    expect(targetFor(slot('B.C1'), 3).reps).toBeUndefined()
    expect(targetFor(slot('B.C2'), 3)).toMatchObject({ sets: 3, reps: 8 })
  })

  it('every slot exercise and alternative is defined', () => {
    for (const slots of Object.values(SESSION_SLOTS)) {
      for (const s of slots) {
        expect(PLAN_EXERCISES[s.exercise], s.exercise).toBeDefined()
        for (const alt of PLAN_EXERCISES[s.exercise].alternatives) expect(PLAN_EXERCISES[alt], alt).toBeDefined()
      }
    }
  })

  it('dumbbell lifts step in 2 kg, barbell lifts in 2.5 kg', () => {
    expect(PLAN_EXERCISES['Neutral-grip DB Bench Press'].stepKg).toBe(2)
    expect(PLAN_EXERCISES['Chest-supported DB Row'].stepKg).toBe(2)
    expect(PLAN_EXERCISES['Back Squat'].stepKg).toBe(2.5)
  })
})
