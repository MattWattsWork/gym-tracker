import { PLAN_ID } from './strengthPlan'
import type { PlanSession, PlanState, PlanWorkoutRef, SessionCode } from './types'

export const WEEKS_PER_BLOCK = 12
/** A session key of this plan, e.g. "s1:b1-test" or "s1:b2-w03-A". */
export const PLAN_KEY_PATTERN = new RegExp(`^${PLAN_ID}:b([1-9]\\d*)-(test|w(0[1-9]|1[0-2])-([AB]))$`)
export const PLAN_SLOT_PATTERN = /^(T\.[1-4]|A\.(P|A1|A2|B1|B2|C)|B\.(P|A1|A2|B1|B2|C1|C2))$/

const pad = (n: number) => String(n).padStart(2, '0')

export function planKey(s: Omit<PlanSession, 'key'>): string {
  return s.code === 'T' ? `${PLAN_ID}:b${s.block}-test` : `${PLAN_ID}:b${s.block}-w${pad(s.week)}-${s.code}`
}

export function parsePlanKey(key: string): PlanSession | null {
  const match = PLAN_KEY_PATTERN.exec(key)
  if (!match) return null
  const block = Number(match[1])
  if (match[2] === 'test') return { key, block, week: 0, code: 'T' }
  return { key, block, week: Number(match[3]), code: match[4] as SessionCode }
}

/** Sessions in queue order. Only block 1 starts with the strength test. */
export function sessionsForBlock(block: number): PlanSession[] {
  const sessions: PlanSession[] = []
  const add = (week: number, code: SessionCode) => sessions.push({ key: planKey({ block, week, code }), block, week, code })
  if (block === 1) add(0, 'T')
  for (let week = 1; week <= WEEKS_PER_BLOCK; week++) {
    add(week, 'A')
    add(week, 'B')
  }
  return sessions
}

export function sessionTitle(s: PlanSession): string {
  return s.code === 'T' ? 'Strength test' : `Week ${s.week} · Session ${s.code}`
}

export function sessionShortTitle(s: PlanSession): string {
  return s.code === 'T' ? 'Strength test' : `Week ${s.week} · ${s.code}`
}

/** "Block 1 · Week 3 · Session A", or '' for a key that isn't a plan session. */
export function planSessionLabel(key: string): string {
  const session = parsePlanKey(key)
  return session ? `Block ${session.block} · ${sessionTitle(session)}` : ''
}

/** Where the owner is in the plan, worked out from the plan workouts logged so far. */
export function derivePlanState(workouts: readonly PlanWorkoutRef[]): PlanState {
  const parsed = workouts
    .map((w) => ({ workout: w, session: parsePlanKey(w.planKey) }))
    .filter((p): p is { workout: PlanWorkoutRef; session: PlanSession } => p.session !== null)
  const block = parsed.reduce((max, p) => Math.max(max, p.session.block), 1)
  const sessions = sessionsForBlock(block)
  const done = new Set(parsed.filter((p) => p.workout.hasSets).map((p) => p.session.key))
  const doneCount = sessions.filter((s) => done.has(s.key)).length
  const next = sessions.find((s) => !done.has(s.key))

  if (!next) {
    return { block, doneCount, totalCount: sessions.length, next: sessionsForBlock(block + 1)[0], blockComplete: true }
  }
  const started = parsed.find((p) => p.session.key === next.key && !p.workout.hasSets)
  return {
    block,
    doneCount,
    totalCount: sessions.length,
    next,
    blockComplete: false,
    ...(started ? { startedWorkoutId: started.workout.id } : {}),
  }
}
