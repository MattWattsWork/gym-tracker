import { describe, expect, it } from 'vitest'
import { csvCell, toCsv } from './csv'

describe('csvCell', () => {
  it('leaves plain text and numbers alone', () => {
    expect(csvCell('Bench Press')).toBe('Bench Press')
    expect(csvCell(62.5)).toBe('62.5')
    expect(csvCell(undefined)).toBe('')
    expect(csvCell(null)).toBe('')
  })

  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('Felt good, slept well')).toBe('"Felt good, slept well"')
    expect(csvCell('Coach said "deeper"')).toBe('"Coach said ""deeper"""')
    expect(csvCell('line one\nline two')).toBe('"line one\nline two"')
  })

  it('stops spreadsheets treating text as a formula', () => {
    expect(csvCell('=SUM(A1:A9)')).toBe("'=SUM(A1:A9)")
    expect(csvCell('+1 rep next time')).toBe("'+1 rep next time")
    expect(csvCell('-5 kg drop set')).toBe("'-5 kg drop set")
    expect(csvCell('@gym')).toBe("'@gym")
  })
})

describe('toCsv', () => {
  it('writes a UTF-8 marker, header and CRLF rows', () => {
    expect(
      toCsv(
        ['a', 'b'],
        [
          [1, 'x'],
          [2, null],
        ],
      ),
    ).toBe('﻿a,b\r\n1,x\r\n2,\r\n')
  })
})
