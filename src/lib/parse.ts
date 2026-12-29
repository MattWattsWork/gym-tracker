export const MAX_WEIGHT = 1500
export const MAX_REPS = 999
export const MAX_SECONDS = 3600
export const MAX_METRES = 10000

const DECIMAL = /^(\d+(\.\d*)?|\.\d+)$/
const WHOLE = /^\d+$/

/** Parses a typed weight. Accepts "62.5" or "62,5". 0 is allowed (bodyweight). */
export function parseWeight(text: string): number | null {
  const cleaned = text.trim().replace(',', '.')
  if (!DECIMAL.test(cleaned)) return null
  const value = Number(cleaned)
  return value >= 0 && value <= MAX_WEIGHT ? value : null
}

/** Parses a typed rep count: a whole number from 1 to 999. */
export function parseReps(text: string): number | null {
  const cleaned = text.trim()
  if (!WHOLE.test(cleaned)) return null
  const value = Number(cleaned)
  return value >= 1 && value <= MAX_REPS ? value : null
}

function parseWhole(text: string, max: number): number | null {
  const cleaned = text.trim()
  if (!WHOLE.test(cleaned)) return null
  const value = Number(cleaned)
  return value >= 1 && value <= max ? value : null
}

/** Parses a typed hold time: whole seconds from 1 to 3600. */
export function parseSeconds(text: string): number | null {
  return parseWhole(text, MAX_SECONDS)
}

/** Parses a typed distance: whole metres from 1 to 10000. */
export function parseMetres(text: string): number | null {
  return parseWhole(text, MAX_METRES)
}
