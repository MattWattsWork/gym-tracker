import { describe, expect, it } from 'vitest'
import {
  derivePlanState,
  parsePlanKey,
  planKey,
  planSessionLabel,
  sessionShortTitle,
  sessionTitle,
  sessionsForBlock,
} from './queue'
import type { PlanWorkoutRef } from './types'

const done = (keys: string[]): PlanWorkoutRef[] => keys.map((planKey, i) => ({ id: i + 1, planKey, hasSets: true }))

describe('plan keys', () => {
  it('formats and parses keys', () => {
    expect(planKey({ block: 1, week: 3, code: 'A' })).toBe('s1:b1-w03-A')
    expect(planKey({ block: 2, week: 0, code: 'T' })).toBe('s1:b2-test')
    expect(parsePlanKey('s1:b1-w03-A')).toEqual({ key: 's1:b1-w03-A', block: 1, week: 3, code: 'A' })
    expect(parsePlanKey('s1:b1-w13-A')).toBeNull()
    expect(parsePlanKey('junk')).toBeNull()
  })

  it('block 1 has the test then 24 sessions; later blocks have 24', () => {
    expect(sessionsForBlock(1)).toHaveLength(25)
    expect(sessionsForBlock(2)).toHaveLength(24)
    expect(sessionsForBlock(1)[1].key).toBe('s1:b1-w01-A')
    expect(sessionsForBlock(1)[2].key).toBe('s1:b1-w01-B')
    expect(sessionsForBlock(2)[0].key).toBe('s1:b2-w01-A')
  })

  it('titles sessions', () => {
    expect(sessionShortTitle(parsePlanKey('s1:b1-w03-B')!)).toBe('Week 3 · B')
    expect(sessionTitle(parsePlanKey('s1:b1-w03-B')!)).toBe('Week 3 · Session B')
    expect(sessionTitle(parsePlanKey('s1:b1-test')!)).toBe('Strength test')
    expect(planSessionLabel('s1:b1-test')).toBe('Block 1 · Strength test')
    expect(planSessionLabel('s1:b2-w12-A')).toBe('Block 2 · Week 12 · Session A')
    expect(planSessionLabel('nope')).toBe('')
  })
})

describe('derivePlanState', () => {
  it('starts at the strength test', () => {
    expect(derivePlanState([])).toMatchObject({
      block: 1,
      doneCount: 0,
      totalCount: 25,
      blockComplete: false,
      next: { key: 's1:b1-test' },
    })
  })

  it('a workout with no sets is started, not done', () => {
    const state = derivePlanState([{ id: 7, planKey: 's1:b1-test', hasSets: false }])
    expect(state.next.key).toBe('s1:b1-test')
    expect(state.startedWorkoutId).toBe(7)
    expect(state.doneCount).toBe(0)
  })

  it('a deleted earlier session becomes next again', () => {
    const state = derivePlanState(done(['s1:b1-test', 's1:b1-w01-B']))
    expect(state.next.key).toBe('s1:b1-w01-A')
    expect(state.doneCount).toBe(2)
  })

  it('offers the next block when every session is done', () => {
    const state = derivePlanState(done(sessionsForBlock(1).map((s) => s.key)))
    expect(state).toMatchObject({ block: 1, blockComplete: true, doneCount: 25, totalCount: 25 })
    expect(state.next.key).toBe('s1:b2-w01-A')
  })

  it('moves to the newest block once it has a workout', () => {
    const state = derivePlanState(done([...sessionsForBlock(1).map((s) => s.key), 's1:b2-w01-A']))
    expect(state).toMatchObject({ block: 2, doneCount: 1, totalCount: 24, next: { key: 's1:b2-w01-B' } })
  })
})
