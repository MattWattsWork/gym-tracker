import { describe, expect, it } from 'vitest'
import { kgToDisplay } from '../lib/units'
import {
  FIRST_TIME_TEXT,
  RIR_ONLY_TEXT,
  mainLiftSuggestion,
  roundSuggestion,
  secondarySuggestion,
  sourceWeek,
  testedMaxKg,
} from './suggest'

const sets = (...pairs: Array<[number, number]>) => pairs.map(([weightKg, reps]) => ({ weightKg, reps }))
const main = { bodyweightKg: null, bodyweightLoaded: false, stepKg: 2.5 as const, unit: 'kg' as const }
const secondary = { exactSource: true, sourceTargetReps: 5, stepKg: 2 as const, unit: 'kg' as const }

describe('roundSuggestion', () => {
  it('rounds dumbbells to 2 kg, never 26.5', () => {
    expect(roundSuggestion(26.5, 2, 'kg', 'up')).toBe(28)
    expect(roundSuggestion(24.6, 2, 'kg')).toBe(24)
  })

  it('rounds barbell to 2.5 kg, or 5 lb in lb mode', () => {
    expect(roundSuggestion(81, 2.5, 'kg')).toBe(80)
    expect(kgToDisplay(roundSuggestion(80, 2.5, 'lb'), 'lb')).toBe(175)
  })

  it('shows dumbbells in lb as the converted 2 kg step', () => {
    expect(kgToDisplay(roundSuggestion(24.6, 2, 'lb'), 'lb')).toBe(52.9)
  })
})

describe('main lifts', () => {
  it('suggests % of tested max', () => {
    expect(mainLiftSuggestion({ ...main, pct: 0.8, maxKg: 100 })).toEqual({ weightKg: 80, text: '~80 kg' })
  })

  it('pull-up uses total load', () => {
    expect(testedMaxKg(sets([20, 1]), 80, true)).toBe(100)
    const loaded = { ...main, bodyweightKg: 80, bodyweightLoaded: true, maxKg: 100 }
    expect(mainLiftSuggestion({ ...loaded, pct: 0.85 })).toEqual({ weightKg: 5, text: '+5 kg' })
    expect(mainLiftSuggestion({ ...loaded, pct: 0.7 })).toEqual({ weightKg: 0, text: 'Bodyweight' })
  })

  it('pull-up without bodyweight has no max', () => {
    expect(testedMaxKg(sets([20, 3]), null, true)).toBeNull()
  })

  it('estimates the max from a rep max with Epley', () => {
    expect(testedMaxKg(sets([90, 3], [100, 1]), null, false)).toBe(100)
    expect(testedMaxKg(sets([90, 5]), null, false)).toBe(105)
    expect(testedMaxKg([], null, false)).toBeNull()
  })

  it('no max means RIR guidance only', () => {
    expect(mainLiftSuggestion({ ...main, pct: 0.8, maxKg: null })).toEqual({ weightKg: null, text: RIR_ONLY_TEXT })
  })
})

describe('secondary lifts', () => {
  it('picks the week each week builds on', () => {
    expect([2, 6, 7, 8, 12].map(sourceWeek)).toEqual([1, 5, 4, 7, 11])
  })

  it('adds 2.5% rounded up to the dumbbell step when every rep was hit', () => {
    const s = secondarySuggestion({ ...secondary, week: 3, sourceSets: sets([24, 5], [24, 5], [24, 5]) })
    expect(s).toEqual({ weightKg: 26, text: '~26 kg' })
  })

  it('holds after a missed rep', () => {
    expect(secondarySuggestion({ ...secondary, week: 3, sourceSets: sets([24, 5], [24, 5], [24, 4]) }).weightKg).toBe(24)
  })

  it('holds when the source is not last week', () => {
    expect(secondarySuggestion({ ...secondary, week: 3, exactSource: false, sourceSets: sets([24, 5]) }).weightKg).toBe(24)
  })

  it('deload is 70% of the source week', () => {
    expect(secondarySuggestion({ ...secondary, week: 6, sourceSets: sets([24, 5]) }).weightKg).toBe(16)
  })

  it('week 7 returns to the week-4 weight', () => {
    expect(secondarySuggestion({ ...secondary, week: 7, sourceSets: sets([22, 5], [22, 5], [22, 5]) }).weightKg).toBe(22)
  })

  it('first week asks for a 3-in-reserve weight', () => {
    expect(secondarySuggestion({ ...secondary, week: 1, sourceSets: null })).toEqual({ weightKg: null, text: FIRST_TIME_TEXT })
    expect(secondarySuggestion({ ...secondary, week: 4, sourceSets: [] }).text).toBe(FIRST_TIME_TEXT)
  })

  it('always moves up at least one step', () => {
    expect(secondarySuggestion({ ...secondary, week: 3, stepKg: 2.5, sourceSets: sets([20, 5]) }).weightKg).toBe(22.5)
  })
})
