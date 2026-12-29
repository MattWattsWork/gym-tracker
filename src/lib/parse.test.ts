import { describe, expect, it } from 'vitest'
import { parseMetres, parseReps, parseSeconds, parseWeight } from './parse'

describe('parseWeight', () => {
  it('reads plain and decimal numbers', () => {
    expect(parseWeight('80')).toBe(80)
    expect(parseWeight('62.5')).toBe(62.5)
    expect(parseWeight(' 80 ')).toBe(80)
    expect(parseWeight('62.')).toBe(62)
  })

  it('accepts a comma as the decimal separator', () => {
    expect(parseWeight('62,5')).toBe(62.5)
  })

  it('allows 0 for bodyweight', () => {
    expect(parseWeight('0')).toBe(0)
  })

  it('rejects empty, negative, non-numeric and absurd values', () => {
    expect(parseWeight('')).toBeNull()
    expect(parseWeight('-5')).toBeNull()
    expect(parseWeight('abc')).toBeNull()
    expect(parseWeight('1e3')).toBeNull()
    expect(parseWeight('5000')).toBeNull()
  })
})

describe('parseReps', () => {
  it('reads whole numbers', () => {
    expect(parseReps('8')).toBe(8)
    expect(parseReps(' 12 ')).toBe(12)
  })

  it('rejects zero, decimals, empty and absurd values', () => {
    expect(parseReps('0')).toBeNull()
    expect(parseReps('8.5')).toBeNull()
    expect(parseReps('')).toBeNull()
    expect(parseReps('1000')).toBeNull()
  })
})

describe('parseSeconds', () => {
  it('accepts whole seconds from 1 to 3600', () => {
    expect(parseSeconds('45')).toBe(45)
    expect(parseSeconds('3600')).toBe(3600)
  })

  it('rejects zero, decimals and anything over an hour', () => {
    expect(parseSeconds('0')).toBeNull()
    expect(parseSeconds('4.5')).toBeNull()
    expect(parseSeconds('3601')).toBeNull()
    expect(parseSeconds('')).toBeNull()
  })
})

describe('parseMetres', () => {
  it('accepts whole metres from 1 to 10000', () => {
    expect(parseMetres('40')).toBe(40)
    expect(parseMetres('10000')).toBe(10000)
  })

  it('rejects zero, decimals and over 10 km', () => {
    expect(parseMetres('0')).toBeNull()
    expect(parseMetres('30.5')).toBeNull()
    expect(parseMetres('10001')).toBeNull()
  })
})
