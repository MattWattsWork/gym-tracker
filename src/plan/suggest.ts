import { estimateOneRepMax, type SetLike } from '../lib/calc'
import { LB_PER_KG, formatWeight, type WeightUnit } from '../lib/units'

/** A suggested working weight for one exercise, with the text shown beside its target. */
export interface Suggestion {
  weightKg: number | null
  text: string
}

export const RIR_ONLY_TEXT = 'Choose by reps in reserve'
export const FIRST_TIME_TEXT = 'Pick a weight you could do 3 more reps with'

const EPSILON = 1e-9
type Step = 2 | 2.5
type Mode = 'nearest' | 'up'

const roundBy = (value: number, step: number, mode: Mode) =>
  (mode === 'up' ? Math.ceil(value / step - EPSILON) : Math.round(value / step)) * step

/**
 * Rounds a suggested weight (kg) to something loadable. Dumbbells (2 kg) round in kg in either
 * unit. Barbells and machines round to 2.5 kg, or to 5 lb when the app shows pounds.
 */
export function roundSuggestion(kg: number, stepKg: Step, unit: WeightUnit, mode: Mode = 'nearest'): number {
  if (stepKg === 2.5 && unit === 'lb') return roundBy(kg * LB_PER_KG, 5, mode) / LB_PER_KG
  return roundBy(kg, stepKg, mode)
}

/** The smallest loadable weight above `kg`. */
function nextStepAbove(kg: number, stepKg: Step, unit: WeightUnit): number {
  if (stepKg === 2.5 && unit === 'lb') return (Math.floor(kg * LB_PER_KG / 5 + EPSILON) + 1) * 5 / LB_PER_KG
  return (Math.floor(kg / stepKg + EPSILON) + 1) * stepKg
}

const approx = (kg: number, unit: WeightUnit): Suggestion => ({ weightKg: kg, text: `~${formatWeight(kg, unit)}` })

/**
 * Best estimated one-rep max (Epley) from test sets. For bodyweight-loaded lifts each set's load
 * is bodyweight + added weight, so without a bodyweight there is no max.
 */
export function testedMaxKg(sets: readonly SetLike[], bodyweightKg: number | null, bodyweightLoaded: boolean): number | null {
  if (bodyweightLoaded && bodyweightKg === null) return null
  const extra = bodyweightLoaded ? (bodyweightKg ?? 0) : 0
  const best = sets.reduce((max, s) => Math.max(max, estimateOneRepMax(s.weightKg + extra, s.reps)), 0)
  return best > 0 ? best : null
}

/** Main lifts: a percentage of the tested max. */
export function mainLiftSuggestion(i: {
  pct: number
  maxKg: number | null
  bodyweightKg: number | null
  bodyweightLoaded: boolean
  stepKg: Step
  unit: WeightUnit
}): Suggestion {
  if (i.maxKg === null) return { weightKg: null, text: RIR_ONLY_TEXT }
  if (!i.bodyweightLoaded) return approx(roundSuggestion(i.pct * i.maxKg, i.stepKg, i.unit), i.unit)
  if (i.bodyweightKg === null) return { weightKg: null, text: RIR_ONLY_TEXT }
  const added = roundSuggestion(i.pct * i.maxKg - i.bodyweightKg, i.stepKg, i.unit)
  if (added <= 0) return { weightKg: 0, text: 'Bodyweight' }
  return { weightKg: added, text: `+${formatWeight(added, i.unit)}` }
}

/** The plan week whose weights a secondary lift builds on. */
export function sourceWeek(week: number): number {
  if (week === 6) return 5
  if (week === 7) return 4
  if (week === 12) return 11
  return week - 1
}

/**
 * Secondary lifts: +2.5% (at least one step) when every set hit the target reps, otherwise the
 * same weight. Deload weeks take 70%; week 7 returns to the week-4 weight. When the exact source
 * week is missing (`exactSource` false) the weight holds.
 */
export function secondarySuggestion(i: {
  week: number
  sourceSets: readonly SetLike[] | null
  exactSource: boolean
  sourceTargetReps: number
  stepKg: Step
  unit: WeightUnit
}): Suggestion {
  if (i.week === 1 || !i.sourceSets || i.sourceSets.length === 0) return { weightKg: null, text: FIRST_TIME_TEXT }
  const top = Math.max(...i.sourceSets.map((s) => s.weightKg))
  if (i.week === 6 || i.week === 12) return approx(roundSuggestion(top * 0.7, i.stepKg, i.unit), i.unit)
  if (i.week === 7 || !i.exactSource) return approx(top, i.unit)
  if (i.sourceSets.every((s) => s.reps >= i.sourceTargetReps)) {
    const up = roundSuggestion(top * 1.025, i.stepKg, i.unit, 'up')
    return approx(Math.max(up, nextStepAbove(top, i.stepKg, i.unit)), i.unit)
  }
  return approx(top, i.unit)
}
