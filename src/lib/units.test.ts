import { describe, expect, it } from 'vitest'
import { displayToKg, formatVolume, formatWeight, kgToDisplay, weightStep } from './units'

describe('formatVolume', () => {
  it('rounds to a whole number with thousands separators', () => {
    expect(formatVolume(1440, 'kg')).toBe('1,440 kg')
    expect(formatVolume(1000, 'lb')).toBe('2,205 lb')
  })
})

describe('kgToDisplay', () => {
  it('keeps kg, rounded to 2 decimals', () => {
    expect(kgToDisplay(62.5, 'kg')).toBe(62.5)
    expect(kgToDisplay(61.23496, 'kg')).toBe(61.23)
  })

  it('converts to lb, rounded to 1 decimal', () => {
    expect(kgToDisplay(100, 'lb')).toBe(220.5)
  })
})

describe('displayToKg', () => {
  it('keeps kg values as typed', () => {
    expect(displayToKg(62.5, 'kg')).toBe(62.5)
  })

  it('round-trips a typed lb value without drift', () => {
    const kg = displayToKg(135, 'lb')
    expect(kg).toBeCloseTo(61.235, 3)
    expect(kgToDisplay(kg, 'lb')).toBe(135)
  })
})

describe('formatWeight', () => {
  it('drops trailing zeros and adds the unit', () => {
    expect(formatWeight(62.5, 'kg')).toBe('62.5 kg')
    expect(formatWeight(60, 'kg')).toBe('60 kg')
    expect(formatWeight(100, 'lb')).toBe('220.5 lb')
  })
})

describe('weightStep', () => {
  it('steps 2.5 kg or 5 lb', () => {
    expect(weightStep('kg')).toBe(2.5)
    expect(weightStep('lb')).toBe(5)
  })
})
