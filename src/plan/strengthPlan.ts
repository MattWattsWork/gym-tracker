import type { PlanExerciseDef, PlanSlotDef, SessionCode } from './types'

/**
 * The 12-week strength block: two full-body sessions a week (A and B) after a one-off strength
 * test, using the "3-to-5" strength method. Targets per week live in targets.ts.
 * Changing the plan? Give it a new PLAN_ID and keep this one, so past workouts keep their labels.
 * The app reads one plan at a time (queue, targets, backup checks), so supporting two plans side
 * by side would also mean recognising old keys in src/plan/queue.ts.
 */
export const PLAN_ID = 's1'

const defs: PlanExerciseDef[] = [
  // Session A
  { name: 'Box Jump', muscleGroup: 'Legs', measure: 'weight_reps', stepKg: 2.5, alternatives: ['Broad Jump'] },
  { name: 'Back Squat', muscleGroup: 'Legs', measure: 'weight_reps', stepKg: 2.5, alternatives: ['Hack Squat', 'Leg Press'] },
  {
    name: 'Weighted Pull-up',
    muscleGroup: 'Back',
    measure: 'weight_reps',
    stepKg: 2.5,
    alternatives: ['Lat Pulldown'],
    bodyweightLoaded: true,
  },
  { name: 'Neutral-grip DB Bench Press', muscleGroup: 'Chest', measure: 'weight_reps', stepKg: 2, alternatives: ['Chest Press Machine'] },
  { name: 'Single-leg RDL', muscleGroup: 'Legs', measure: 'weight_reps', stepKg: 2, alternatives: [], perLeg: true },
  { name: "Farmer's Carry", muscleGroup: 'Other', measure: 'distance', stepKg: 2, alternatives: [] },
  // Session B
  {
    name: 'Rotational Med-ball Throw',
    muscleGroup: 'Core',
    measure: 'weight_reps',
    stepKg: 2.5,
    alternatives: ['Cable Rotational Punch'],
  },
  { name: 'Trap-bar Deadlift', muscleGroup: 'Legs', measure: 'weight_reps', stepKg: 2.5, alternatives: [] },
  { name: 'Overhead Press', muscleGroup: 'Shoulders', measure: 'weight_reps', stepKg: 2.5, alternatives: ['Shoulder Press Machine'] },
  {
    name: 'Bulgarian Split Squat',
    muscleGroup: 'Legs',
    measure: 'weight_reps',
    stepKg: 2,
    alternatives: ['Single-leg Leg Press'],
    perLeg: true,
  },
  {
    name: 'Chest-supported DB Row',
    muscleGroup: 'Back',
    measure: 'weight_reps',
    stepKg: 2,
    alternatives: ['Chest-supported Row Machine', 'Seated Cable Row'],
  },
  { name: 'Dead Hang', muscleGroup: 'Back', measure: 'time', stepKg: 2.5, alternatives: [] },
  { name: 'Cable Pallof Press', muscleGroup: 'Core', measure: 'weight_reps', stepKg: 2.5, alternatives: ['Band Pallof Press'] },
  // Alternatives (machine or substitute versions)
  { name: 'Broad Jump', muscleGroup: 'Legs', measure: 'weight_reps', stepKg: 2.5, alternatives: [] },
  { name: 'Hack Squat', muscleGroup: 'Legs', measure: 'weight_reps', stepKg: 2.5, alternatives: [] },
  { name: 'Leg Press', muscleGroup: 'Legs', measure: 'weight_reps', stepKg: 2.5, alternatives: [] },
  { name: 'Lat Pulldown', muscleGroup: 'Back', measure: 'weight_reps', stepKg: 2.5, alternatives: [] },
  { name: 'Chest Press Machine', muscleGroup: 'Chest', measure: 'weight_reps', stepKg: 2.5, alternatives: [] },
  { name: 'Cable Rotational Punch', muscleGroup: 'Core', measure: 'weight_reps', stepKg: 2.5, alternatives: [] },
  { name: 'Shoulder Press Machine', muscleGroup: 'Shoulders', measure: 'weight_reps', stepKg: 2.5, alternatives: [] },
  { name: 'Single-leg Leg Press', muscleGroup: 'Legs', measure: 'weight_reps', stepKg: 2.5, alternatives: [], perLeg: true },
  { name: 'Chest-supported Row Machine', muscleGroup: 'Back', measure: 'weight_reps', stepKg: 2.5, alternatives: [] },
  { name: 'Seated Cable Row', muscleGroup: 'Back', measure: 'weight_reps', stepKg: 2.5, alternatives: [] },
  { name: 'Band Pallof Press', muscleGroup: 'Core', measure: 'weight_reps', stepKg: 2.5, alternatives: [] },
]

/** Every exercise the plan uses, keyed by exact name. */
export const PLAN_EXERCISES: Readonly<Record<string, PlanExerciseDef>> = Object.fromEntries(defs.map((d) => [d.name, d]))

export const SESSION_SLOTS: Readonly<Record<SessionCode, readonly PlanSlotDef[]>> = {
  T: [
    { id: 'T.1', pairLabel: '', exercise: 'Back Squat', role: 'test' },
    { id: 'T.2', pairLabel: '', exercise: 'Weighted Pull-up', role: 'test' },
    { id: 'T.3', pairLabel: '', exercise: 'Trap-bar Deadlift', role: 'test' },
    { id: 'T.4', pairLabel: '', exercise: 'Overhead Press', role: 'test' },
  ],
  A: [
    { id: 'A.P', pairLabel: '', exercise: 'Box Jump', role: 'power' },
    { id: 'A.A1', pairLabel: 'A1', exercise: 'Back Squat', role: 'main' },
    { id: 'A.A2', pairLabel: 'A2', exercise: 'Weighted Pull-up', role: 'main' },
    { id: 'A.B1', pairLabel: 'B1', exercise: 'Neutral-grip DB Bench Press', role: 'secondary' },
    { id: 'A.B2', pairLabel: 'B2', exercise: 'Single-leg RDL', role: 'secondary' },
    { id: 'A.C', pairLabel: 'C', exercise: "Farmer's Carry", role: 'accessory' },
  ],
  B: [
    { id: 'B.P', pairLabel: '', exercise: 'Rotational Med-ball Throw', role: 'power' },
    { id: 'B.A1', pairLabel: 'A1', exercise: 'Trap-bar Deadlift', role: 'main' },
    { id: 'B.A2', pairLabel: 'A2', exercise: 'Overhead Press', role: 'main' },
    { id: 'B.B1', pairLabel: 'B1', exercise: 'Bulgarian Split Squat', role: 'secondary' },
    { id: 'B.B2', pairLabel: 'B2', exercise: 'Chest-supported DB Row', role: 'secondary' },
    { id: 'B.C1', pairLabel: 'C1', exercise: 'Dead Hang', role: 'accessory' },
    { id: 'B.C2', pairLabel: 'C2', exercise: 'Cable Pallof Press', role: 'accessory' },
  ],
}

export function slotById(id: string): PlanSlotDef | undefined {
  const code = id.split('.')[0] as SessionCode
  return SESSION_SLOTS[code]?.find((slot) => slot.id === id)
}

/** Shown at the top of every plan workout. */
export const GENERAL_NOTES: readonly string[] = [
  'Warm up for 10 minutes, then do 2–4 ramp-up sets of the first main lift.',
  'Main lifts: stop each set with 1–2 reps in reserve. No grinding, no failure.',
  'Move every rep as fast as you can.',
  'Alternate the paired lifts (A1/A2, B1/B2) with about 90 s rest between them. Short on time? Drop sets, not weight.',
  'Finish with 3–5 minutes of slow box breathing.',
]
