import type { PlanSlotDef, Target } from './types'

const MAIN_WEEKS: ReadonlyArray<{ sets: number; reps: string; pct: number; rir: string }> = [
  { sets: 4, reps: '5', pct: 0.75, rir: '3' },
  { sets: 4, reps: '4', pct: 0.78, rir: '2–3' },
  { sets: 4, reps: '4', pct: 0.8, rir: '2' },
  { sets: 5, reps: '3', pct: 0.83, rir: '2' },
  { sets: 5, reps: '3', pct: 0.85, rir: '1–2' },
  { sets: 3, reps: '3', pct: 0.7, rir: '4+' }, // week 6 deload
  { sets: 4, reps: '4', pct: 0.8, rir: '2' },
  { sets: 4, reps: '4', pct: 0.82, rir: '2' },
  { sets: 5, reps: '3', pct: 0.85, rir: '1–2' },
  { sets: 5, reps: '3', pct: 0.87, rir: '1–2' },
  { sets: 4, reps: '2–3', pct: 0.9, rir: '1' },
]

const TEST_TEXT = 'Work up to a heavy single, or a rep max of 5 or fewer. Long rests.'
const RETEST_TEXT = 'Retest: after warming up, a heavy rep max of 5 reps or fewer.'
const TRAP_BAR_NOTE = '3 reps is fine where 4–5 are listed if form slows.'
const PER_LEG_NOTE = 'Reps per leg, weaker leg first.'

const firstNumber = (reps: string) => Number.parseInt(reps, 10)
const isDeload = (week: number) => week === 6 || week === 12

/** Fixed prescriptions for power and accessory exercises (normal weeks). */
function fixed(exercise: string, sets: number): Omit<Target, 'kind'> {
  switch (exercise) {
    case 'Rotational Med-ball Throw':
    case 'Cable Rotational Punch':
      return { sets, reps: 3, text: `${sets} × 3 each side · throw as hard as possible` }
    case "Farmer's Carry":
      return { sets, distanceM: 30, text: `${sets} × 30–40 m · heavy` }
    case 'Dead Hang':
      return { sets, text: `${sets} × max hold` }
    case 'Cable Pallof Press':
    case 'Band Pallof Press':
      return { sets, reps: 8, text: `${sets} × 8–10 each side · 2 s hold` }
    default: // Box jump / broad jump
      return { sets, reps: 3, text: `${sets} × 3 · max height, full reset each rep` }
  }
}

/** This week's target for a plan slot. Week 0 is the strength test. */
export function targetFor(slot: PlanSlotDef, week: number): Target {
  if (week === 0 || slot.role === 'test') return { sets: 1, text: TEST_TEXT, kind: 'test' }

  if (slot.role === 'main') {
    if (week === 12) return { sets: 1, text: RETEST_TEXT, kind: 'test' }
    const w = MAIN_WEEKS[week - 1]
    const kind = week === 6 ? 'deload' : 'normal'
    const parts = [`${w.sets} × ${w.reps}`, `~${Math.round(w.pct * 100)}%`, `${w.rir} in reserve`]
    if (kind === 'deload') parts.unshift('Deload')
    let text = parts.join(' · ')
    if (slot.exercise === 'Trap-bar Deadlift') text += `. ${TRAP_BAR_NOTE}`
    return { sets: w.sets, reps: firstNumber(w.reps), pct: w.pct, text, kind }
  }

  if (slot.role === 'secondary') {
    const deload = isDeload(week)
    const sets = deload ? 2 : 3
    let text = deload ? `Deload · ${sets} × 5 · about 70% of last week` : `${sets} × 5`
    if (slot.exercise === 'Single-leg RDL' || slot.exercise === 'Bulgarian Split Squat') text += `. ${PER_LEG_NOTE}`
    return { sets, reps: 5, text, kind: deload ? 'deload' : 'normal' }
  }

  // Power and accessory work: fixed prescription, fewer sets on deload weeks.
  const deload = isDeload(week)
  const target = fixed(slot.exercise, deload ? 2 : 3)
  return { ...target, text: deload ? `Deload · ${target.text}` : target.text, kind: deload ? 'deload' : 'normal' }
}
