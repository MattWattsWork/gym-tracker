export const MAX_WEIGHT = 1500
export const MAX_REPS = 999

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
