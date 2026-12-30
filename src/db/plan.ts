import { daysBetween, todayISO } from '../lib/dates'
import type { MeasuredSet } from '../lib/prefill'
import type { WeightUnit } from '../lib/units'
import { derivePlanState, parsePlanKey, planKey, sessionShortTitle, sessionTitle } from '../plan/queue'
import { GENERAL_NOTES, PLAN_EXERCISES, PLAN_ID, SESSION_SLOTS, slotById } from '../plan/strengthPlan'
import {
  mainLiftSuggestion,
  secondarySuggestion,
  sourceWeek,
  testedMaxKg,
  type Suggestion,
} from '../plan/suggest'
import { targetFor } from '../plan/targets'
import type { PlanExerciseDef, PlanSession, PlanSlotDef, PlanState } from '../plan/types'
import { db, type Exercise, type Workout, type WorkoutExercise, type WorkoutSet } from './db'
import { getPrefill } from './repo'

export interface PlanLine {
  slotId: string
  pairLabel: string
  name: string
  target: string
  suggestion?: string
}

export interface PlanOverview {
  state: PlanState
  title: string
  shortTitle: string
  lines: PlanLine[]
}

export interface SlotInfo {
  slotId: string
  pairLabel: string
  target: string
  suggestion?: string
  alternatives: Array<{ id: number; name: string }>
  canSwap: boolean
  /** Weight step for this exercise: 2 for dumbbells, 2.5 for barbells and machines. */
  stepKg: number
}

export interface PlanWorkoutInfo {
  session: PlanSession
  title: string
  notes: readonly string[]
  askBodyweight: boolean
  /** Keyed by exercise id. */
  bySlotExercise: Map<number, SlotInfo>
}

/** Values to pre-fill the next set with. A null weight leaves the weight field empty. */
export interface EntryPrefill extends Omit<MeasuredSet, 'weightKg'> {
  weightKg: number | null
}

/** How far back a lift's history can stand in for a missing tested max. */
const FALLBACK_DAYS = 56
const CODE_ORDER = { T: 0, A: 1, B: 2 } as const

const timestamp = () => new Date().toISOString()
const lower = (name: string) => name.trim().toLowerCase()
const queueRank = (s: PlanSession) => s.block * 1000 + s.week * 10 + CODE_ORDER[s.code]
const newestFirst = (a: Workout, b: Workout) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : b.id - a.id)

const planDefs = new Map(Object.values(PLAN_EXERCISES).map((d) => [lower(d.name), d]))
const defFor = (name: string): PlanExerciseDef | undefined => planDefs.get(lower(name))

/**
 * Plan settings for the exercise filling a slot: by its name, else the slot's own exercise
 * (so renaming a plan exercise keeps its step and bodyweight loading).
 */
const planDefFor = (exercise: Exercise, slot: PlanSlotDef): PlanExerciseDef | undefined =>
  defFor(exercise.name) ?? defFor(slot.exercise)

/** Everything about logged plan workouts, read once per query. */
interface PlanData {
  workouts: Workout[]
  links: WorkoutExercise[]
  sets: WorkoutSet[]
  exercisesById: Map<number, Exercise>
  exercisesByName: Map<string, Exercise>
}

async function loadPlanData(): Promise<PlanData> {
  const workouts = await db.workouts.where('planKey').startsWith(`${PLAN_ID}:`).toArray()
  const ids = workouts.map((w) => w.id)
  const [links, sets, exercises] = await Promise.all([
    db.workoutExercises.where('workoutId').anyOf(ids).toArray(),
    db.sets.where('workoutId').anyOf(ids).toArray(),
    db.exercises.toArray(),
  ])
  return {
    workouts: workouts.sort(newestFirst),
    links,
    sets,
    exercisesById: new Map(exercises.map((e) => [e.id, e])),
    exercisesByName: new Map(exercises.map((e) => [lower(e.name), e])),
  }
}

const setsIn = (data: PlanData, workoutId: number, exerciseId: number) =>
  data.sets.filter((s) => s.workoutId === workoutId && s.exerciseId === exerciseId)

/** The exercise that last filled a slot (swaps carry forward), else the slot's default. */
function exerciseForSlot(data: PlanData, slot: PlanSlotDef, exceptWorkoutId?: number): Exercise | undefined {
  for (const workout of data.workouts) {
    if (workout.id === exceptWorkoutId) continue
    const link = data.links.find((l) => l.workoutId === workout.id && l.planSlot === slot.id)
    const exercise = link && data.exercisesById.get(link.exerciseId)
    if (exercise) return exercise
  }
  return data.exercisesByName.get(lower(slot.exercise))
}

/** Bodyweight from the most recent workout that recorded one. */
export async function latestBodyweightKg(): Promise<number | null> {
  const withBodyweight = await db.workouts.filter((w) => w.bodyweightKg !== undefined).toArray()
  return withBodyweight.sort(newestFirst)[0]?.bodyweightKg ?? null
}

/**
 * Best estimated max from the lift's history in the weeks before the block started (not sample
 * data), for when there's no test. Fixed for the block, so it doesn't move as sets are logged.
 */
async function recentMaxKg(
  exerciseId: number,
  bodyweightKg: number | null,
  def: PlanExerciseDef | undefined,
  blockStart: string,
) {
  const sets = await db.sets.where('exerciseId').equals(exerciseId).toArray()
  const workouts = await db.workouts.bulkGet([...new Set(sets.map((s) => s.workoutId))])
  const recent = new Set(
    workouts
      .filter((w): w is Workout => w !== undefined && !w.isSample)
      .filter((w) => {
        const age = daysBetween(w.date, blockStart)
        return age > 0 && age <= FALLBACK_DAYS
      })
      .map((w) => w.id),
  )
  return testedMaxKg(sets.filter((s) => recent.has(s.workoutId)), bodyweightKg, def?.bodyweightLoaded === true)
}

/** Suggested weight for one slot of a session, or null where the plan gives none. */
async function suggestionFor(
  data: PlanData,
  session: PlanSession,
  slot: PlanSlotDef,
  exercise: Exercise | undefined,
  unit: WeightUnit,
): Promise<Suggestion | null> {
  const target = targetFor(slot, session.week)
  if (!exercise || target.kind === 'test') return null
  const def = planDefFor(exercise, slot)
  const stepKg = def?.stepKg ?? 2.5

  if (slot.role === 'main') {
    // Block 1 maxes come from the strength test; later blocks from the previous block's week 12.
    const testKeys =
      session.block === 1
        ? [planKey({ block: 1, week: 0, code: 'T' })]
        : (['A', 'B'] as const).map((code) => planKey({ block: session.block - 1, week: 12, code }))
    const testSets = data.workouts
      .filter((w) => w.planKey !== undefined && testKeys.includes(w.planKey))
      .flatMap((w) => setsIn(data, w.id, exercise.id))
    const bodyweightKg = await latestBodyweightKg()
    const bodyweightLoaded = def?.bodyweightLoaded === true
    const blockStart =
      data.workouts
        .filter((w) => parsePlanKey(w.planKey ?? '')?.block === session.block)
        .map((w) => w.date)
        .sort()[0] ?? todayISO()
    const maxKg =
      testedMaxKg(testSets, bodyweightKg, bodyweightLoaded) ??
      (await recentMaxKg(exercise.id, bodyweightKg, def, blockStart))
    return mainLiftSuggestion({ pct: target.pct ?? 0, maxKg, bodyweightKg, bodyweightLoaded, stepKg, unit })
  }

  if (slot.role === 'secondary') {
    const week = sourceWeek(session.week)
    const base = { week: session.week, stepKg, unit, sourceTargetReps: targetFor(slot, week).reps ?? 5 }
    if (session.week === 1) return secondarySuggestion({ ...base, sourceSets: null, exactSource: false })

    const sourceKey = planKey({ block: session.block, week, code: session.code })
    const source = data.workouts.find((w) => w.planKey === sourceKey)
    const exact = source ? setsIn(data, source.id, exercise.id) : []
    if (exact.length > 0) return secondarySuggestion({ ...base, sourceSets: exact, exactSource: true })

    // Otherwise the latest earlier session of this block where this exercise filled this slot,
    // skipping deload weeks (their lighter weights would drag the suggestion down).
    const rank = queueRank(session)
    const earlier = data.workouts
      .map((w) => ({ w, s: parsePlanKey(w.planKey ?? '') }))
      .filter(
        (x): x is { w: Workout; s: PlanSession } =>
          x.s !== null &&
          x.s.block === session.block &&
          x.s.week !== 6 &&
          x.s.week !== 12 &&
          queueRank(x.s) < rank,
      )
      .sort((a, b) => queueRank(b.s) - queueRank(a.s))
      .find(
        ({ w }) =>
          data.links.some((l) => l.workoutId === w.id && l.planSlot === slot.id && l.exerciseId === exercise.id) &&
          setsIn(data, w.id, exercise.id).length > 0,
      )
    const sourceSets = earlier ? setsIn(data, earlier.w.id, exercise.id) : null
    return secondarySuggestion({ ...base, sourceSets, exactSource: false })
  }

  return null
}

/**
 * Makes sure every exercise the plan uses exists, matching existing ones by name (any case).
 * Returns ids keyed by lower-cased name.
 */
export async function ensurePlanExercises(): Promise<Map<string, number>> {
  return db.transaction('rw', db.exercises, db.sets, async () => {
    const byName = new Map((await db.exercises.toArray()).map((e) => [lower(e.name), e]))
    const ids = new Map<string, number>()
    for (const def of Object.values(PLAN_EXERCISES)) {
      const existing = byName.get(lower(def.name))
      if (existing) {
        // Only an unused exercise changes measure: sets already logged as weight × reps keep meaning that.
        if (
          existing.measure === undefined &&
          def.measure !== 'weight_reps' &&
          (await db.sets.where('exerciseId').equals(existing.id).count()) === 0
        ) {
          await db.exercises.update(existing.id, { measure: def.measure })
        }
        ids.set(lower(def.name), existing.id)
      } else {
        const id = await db.exercises.add({
          name: def.name,
          muscleGroup: def.muscleGroup,
          ...(def.measure !== 'weight_reps' ? { measure: def.measure } : {}),
          createdAt: timestamp(),
        })
        ids.set(lower(def.name), id)
      }
    }
    return ids
  })
}

/**
 * Opens a plan session: returns its workout if one exists, otherwise creates it dated `date`
 * with every slot's exercise added in order.
 */
export async function startPlanSession(key: string, date: string = todayISO()): Promise<number> {
  const session = parsePlanKey(key)
  if (!session) throw new Error(`Not a plan session: ${key}`)
  return db.transaction('rw', db.workouts, db.workoutExercises, db.exercises, db.sets, async () => {
    const existing = await db.workouts.where('planKey').equals(key).first()
    if (existing) {
      // An empty session started on an earlier day is today's workout now.
      if (existing.date !== date && (await db.sets.where('workoutId').equals(existing.id).count()) === 0) {
        await db.workouts.update(existing.id, { date })
      }
      return existing.id
    }

    const ids = await ensurePlanExercises()
    const data = await loadPlanData()
    const used = new Set<number>()
    const exerciseIds = SESSION_SLOTS[session.code].map((slot) => {
      const carried = exerciseForSlot(data, slot)?.id
      const id = carried !== undefined && !used.has(carried) ? carried : ids.get(lower(slot.exercise))!
      used.add(id)
      return id
    })

    const workoutId = await db.workouts.add({ date, planKey: key, createdAt: timestamp() })
    await db.workoutExercises.bulkAdd(
      SESSION_SLOTS[session.code].map((slot, position) => ({
        workoutId,
        exerciseId: exerciseIds[position],
        position,
        planSlot: slot.id,
      })),
    )
    return workoutId
  })
}

/** The next session to do, with each exercise's target and suggested weight. */
export async function getPlanOverview(unit: WeightUnit): Promise<PlanOverview> {
  const data = await loadPlanData()
  const setCounts = new Map<number, number>()
  for (const s of data.sets) setCounts.set(s.workoutId, (setCounts.get(s.workoutId) ?? 0) + 1)
  const state = derivePlanState(
    data.workouts.map((w) => ({ id: w.id, planKey: w.planKey!, hasSets: (setCounts.get(w.id) ?? 0) > 0 })),
  )
  const session = state.next
  const lines: PlanLine[] = []
  for (const slot of SESSION_SLOTS[session.code]) {
    const exercise = exerciseForSlot(data, slot)
    const suggestion = await suggestionFor(data, session, slot, exercise, unit)
    lines.push({
      slotId: slot.id,
      pairLabel: slot.pairLabel,
      name: exercise?.name ?? slot.exercise,
      target: targetFor(slot, session.week).text,
      ...(suggestion ? { suggestion: suggestion.text } : {}),
    })
  }
  return { state, title: sessionTitle(session), shortTitle: sessionShortTitle(session), lines }
}

/** Plan details for a workout's page, or null if it isn't a plan workout. */
export async function getPlanWorkoutInfo(workoutId: number, unit: WeightUnit): Promise<PlanWorkoutInfo | null> {
  const workout = await db.workouts.get(workoutId)
  const session = workout?.planKey ? parsePlanKey(workout.planKey) : null
  if (!session) return null
  const data = await loadPlanData()
  const bySlotExercise = new Map<number, SlotInfo>()
  for (const link of data.links.filter((l) => l.workoutId === workoutId && l.planSlot)) {
    const slot = slotById(link.planSlot!)
    const exercise = data.exercisesById.get(link.exerciseId)
    if (!slot || !exercise) continue
    const suggestion = await suggestionFor(data, session, slot, exercise, unit)
    const options = [slot.exercise, ...(defFor(slot.exercise)?.alternatives ?? [])]
    const def = planDefFor(exercise, slot)
    const target = targetFor(slot, session.week).text
    bySlotExercise.set(exercise.id, {
      slotId: slot.id,
      pairLabel: slot.pairLabel,
      target: def?.bodyweightLoaded ? `${target} Log the added weight only.` : target,
      stepKg: def?.stepKg ?? 2.5,
      ...(suggestion ? { suggestion: suggestion.text } : {}),
      alternatives: options
        .map((name) => data.exercisesByName.get(lower(name)))
        .filter((e): e is Exercise => e !== undefined && e.id !== exercise.id)
        .map((e) => ({ id: e.id, name: e.name })),
      canSwap: setsIn(data, workoutId, exercise.id).length === 0,
    })
  }
  return {
    session,
    title: sessionTitle(session),
    notes: GENERAL_NOTES,
    askBodyweight: session.code === 'T' || session.week === 12,
    bySlotExercise,
  }
}

/** Replaces a slot's exercise with another, before any set of it is logged. */
export async function swapPlanExercise(workoutId: number, slotId: string, exerciseId: number): Promise<void> {
  await db.transaction('rw', db.workoutExercises, db.sets, async () => {
    const links = await db.workoutExercises.where('workoutId').equals(workoutId).toArray()
    const link = links.find((l) => l.planSlot === slotId)
    if (!link) throw new Error('That exercise is not part of this plan workout.')
    if (link.exerciseId === exerciseId) return
    const logged = await db.sets.where('[workoutId+exerciseId]').equals([workoutId, link.exerciseId]).count()
    if (logged > 0) throw new Error('Sets are already logged for this exercise.')
    if (links.some((l) => l.exerciseId === exerciseId)) throw new Error('That exercise is already in this workout.')
    await db.workoutExercises.update(link.id, { exerciseId })
  })
}

/**
 * What to pre-fill the next set with. In a plan slot, the first set uses the suggested weight and
 * the target reps; later sets copy today's previous set, with the target reps. Elsewhere the usual
 * prefill (same set from last session, else today's last set) applies.
 */
export async function getEntryPrefill(
  workoutId: number,
  exerciseId: number,
  unit: WeightUnit = 'kg',
): Promise<EntryPrefill | null> {
  const [workout, link, base] = await Promise.all([
    db.workouts.get(workoutId),
    db.workoutExercises.where('[workoutId+exerciseId]').equals([workoutId, exerciseId]).first(),
    getPrefill(workoutId, exerciseId),
  ])
  const session = workout?.planKey ? parsePlanKey(workout.planKey) : null
  const slot = link?.planSlot ? slotById(link.planSlot) : undefined
  if (!session || !slot) return base

  const target = targetFor(slot, session.week)
  const today = (await db.sets.where('[workoutId+exerciseId]').equals([workoutId, exerciseId]).toArray()).sort(
    (a, b) => a.setNumber - b.setNumber,
  )
  const last = today.at(-1)
  if (last) {
    return {
      weightKg: last.weightKg,
      reps: target.reps ?? last.reps,
      ...(last.durationSec !== undefined ? { durationSec: last.durationSec } : {}),
      ...(last.distanceM !== undefined ? { distanceM: last.distanceM } : {}),
    }
  }

  const data = await loadPlanData()
  const suggestion = await suggestionFor(data, session, slot, data.exercisesById.get(exerciseId), unit)
  const weightKg = suggestion?.weightKg ?? base?.weightKg ?? null
  const reps = target.reps ?? base?.reps
  const distanceM = target.distanceM ?? base?.distanceM
  const durationSec = base?.durationSec
  if (weightKg === null && reps === undefined && distanceM === undefined && durationSec === undefined) return null
  return {
    weightKg,
    reps: reps ?? 1,
    ...(durationSec !== undefined ? { durationSec } : {}),
    ...(distanceM !== undefined ? { distanceM } : {}),
  }
}
