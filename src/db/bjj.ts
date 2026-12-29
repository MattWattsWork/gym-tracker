import { MAX_BJJ_MINUTES, type BjjKind } from '../lib/bjj'
import { db, type BjjSession } from './db'

export interface BjjInput {
  date: string
  minutes: number
  kind: BjjKind
  notes?: string
}

function check(input: Partial<BjjInput>) {
  if (input.date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new Error('Pick a date.')
  if (
    input.minutes !== undefined &&
    !(Number.isInteger(input.minutes) && input.minutes >= 1 && input.minutes <= MAX_BJJ_MINUTES)
  ) {
    throw new Error(`Enter a time from 1 to ${MAX_BJJ_MINUTES} minutes.`)
  }
}

const cleanNotes = (notes?: string) => notes?.trim() || undefined

export async function addBjjSession(input: BjjInput): Promise<number> {
  check(input)
  const notes = cleanNotes(input.notes)
  return db.bjjSessions.add({
    date: input.date,
    minutes: input.minutes,
    kind: input.kind,
    ...(notes ? { notes } : {}),
    createdAt: new Date().toISOString(),
  })
}

export async function updateBjjSession(id: number, changes: Partial<BjjInput>): Promise<void> {
  check(changes)
  const update: Partial<BjjSession> = {}
  if (changes.date !== undefined) update.date = changes.date
  if (changes.minutes !== undefined) update.minutes = changes.minutes
  if (changes.kind !== undefined) update.kind = changes.kind
  if (changes.notes !== undefined) update.notes = cleanNotes(changes.notes)
  await db.bjjSessions.update(id, update)
}

export async function deleteBjjSession(id: number): Promise<void> {
  await db.bjjSessions.delete(id)
}
