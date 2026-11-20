import { describe, expect, it } from 'vitest'
import { bestOneRepMax, estimateOneRepMax, setVolume, topSet, totalVolume } from './calc'

describe('estimateOneRepMax (Epley)', () => {
  it('applies weight × (1 + reps / 30)', () => {
    expect(estimateOneRepMax(60, 5)).toBeCloseTo(70, 10)
    expect(estimateOneRepMax(100, 10)).toBeCloseTo(133.333, 3)
    expect(estimateOneRepMax(80, 3)).toBeCloseTo(88, 10)
  })

  it('returns the weight itself for a single rep', () => {
    expect(estimateOneRepMax(100, 1)).toBe(100)
  })

  it('returns 0 when there is no weight or no reps', () => {
    expect(estimateOneRepMax(100, 0)).toBe(0)
    expect(estimateOneRepMax(0, 10)).toBe(0)
    expect(estimateOneRepMax(-5, 5)).toBe(0)
  })
})

describe('volume', () => {
  it('multiplies weight by reps for one set', () => {
    expect(setVolume({ weightKg: 60, reps: 10 })).toBe(600)
  })

  it('sums weight × reps across sets', () => {
    expect(
      totalVolume([
        { weightKg: 60, reps: 10 },
        { weightKg: 60, reps: 8 },
      ]),
    ).toBe(1080)
  })

  it('treats bodyweight sets as zero volume and an empty list as 0', () => {
    expect(totalVolume([{ weightKg: 0, reps: 12 }])).toBe(0)
    expect(totalVolume([])).toBe(0)
  })
})

describe('topSet', () => {
  it('picks the heaviest set', () => {
    const sets = [
      { weightKg: 60, reps: 10 },
      { weightKg: 80, reps: 3 },
      { weightKg: 70, reps: 6 },
    ]
    expect(topSet(sets)).toBe(sets[1])
  })

  it('breaks a weight tie with more reps', () => {
    const sets = [
      { weightKg: 80, reps: 3 },
      { weightKg: 80, reps: 5 },
    ]
    expect(topSet(sets)).toBe(sets[1])
  })

  it('returns undefined for no sets', () => {
    expect(topSet([])).toBeUndefined()
  })
})

describe('bestOneRepMax', () => {
  it('returns the highest estimate across sets', () => {
    const best = bestOneRepMax([
      { weightKg: 100, reps: 1 },
      { weightKg: 90, reps: 5 },
      { weightKg: 80, reps: 10 },
    ])
    expect(best).toBeCloseTo(106.667, 3)
  })

  it('returns 0 for no sets', () => {
    expect(bestOneRepMax([])).toBe(0)
  })
})
