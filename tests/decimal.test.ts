import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { decimalEvidence, fromNumber, parseAmount, plus, toPlain, toScale } from '../src/core/decimal'
import type { DecimalMark } from '../src/core/types'

const read = (s: string, mark: DecimalMark = '.', scale = 2) => {
  const a = parseAmount(s, mark)
  return a && toScale(a, scale)?.value
}

describe('written amounts', () => {
  it.each<[string, DecimalMark, number | null]>([
    ['1,234.56', '.', 123456],
    ['1.234,56', ',', 123456],
    ['1 234,56', ',', 123456],
    ['1\u00a0234,56', ',', 123456],
    ['1\u202f234\u202f567,89', ',', 123456789],
    ["1'234.50", '.', 123450],
    ['1’234.50', '.', 123450],
    ['12,34,567.89', '.', 123456789],
    ['(1,234.56)', '.', -123456],
    ['($1,234.56)', '.', -123456],
    ['$(1,234.56)', '.', -123456],
    ['1.234,56-', ',', -123456],
    ['-1,234.56', '.', -123456],
    ['\u22121,234.56', '.', -123456],
    ['- 45.00', '.', -4500],
    ['+45.00', '.', 4500],
    ['€ 50,-', ',', 5000],
    ['50,--', ',', 5000],
    ['50.-', '.', 5000],
    ['€ -50,-', ',', -5000],
    ['.50', '.', 50],
    ['$.50', '.', 50],
    ['Rs.500', '.', 50000],
    ['Rs. 1,500.25', '.', 150025],
    ['1.234,56 TL', ',', 123456],
    ['R$ 1.234,56', ',', 123456],
    ['1,234.56 CR', '.', 123456],
    ['USD 1,234.56', '.', 123456],
    ['1.5E+3', '.', 150000],
    ['1,5E+03', ',', 150000],
    ['١٢٣٤٫٥٠', '.', 123450],
    ['१२३४.७९', '.', 123479],
    ['１，２３４．５６', '.', 123456],
    ['0', '.', 0],
    ['-0.00', '.', 0],
    ['0.005', '.', 1],
    ['12.34.56', '.', null],
    ['26.12.2026', ',', null],
    ['1,23,4.00', '.', null],
    ['1.234.56', ',', null],
    ['Invoice 42', '.', null],
    ['12%', '.', null],
    ['', '.', null],
    ['-', '.', null],
    ['EUR', '.', null],
    ['1,234.56', ',', null],
    ['(12', '.', null],
  ])('%s', (text, mark, value) => {
    expect(read(text, mark)).toBe(value)
  })

  it('names the currency and the CR or DR mark', () => {
    expect(parseAmount('€ 12.00', '.')?.currency).toBe('EUR')
    expect(parseAmount('12.00 US$', '.')?.currency).toBe('USD')
    expect(parseAmount('$12.00', '.')?.currency).toBe('$')
    expect(parseAmount('12.00 Dr', '.')?.mark).toBe('DR')
    expect(parseAmount('12.00 cr.', '.')?.mark).toBe('CR')
    expect(parseAmount('1.234,00 S', ',')?.mark).toBe('DR')
    expect(parseAmount('1.234,00 (A)', ',')?.mark).toBe('CR')
    expect(parseAmount('12 B', '.')).toBeNull()
  })
  it('adds exactly', () => {
    const sum = (x: string, y: string) => plus(parseAmount(x, '.')!, parseAmount(y, '.')!)
    expect(sum('0.1', '0.20')).toMatchObject({ digits: '30', decimals: 2, negative: false })
    expect(sum('10', '-12.345')).toMatchObject({ digits: '2345', decimals: 3, negative: true })
    expect(sum('99999999999999', '0.001')).toBeNull()
  })
})

describe('decimal evidence', () => {
  it.each([
    ['1,234.56', 'dot'], ['1.234,56', 'comma'], ['12,5', 'comma'], ['12.50', 'dot'], ['1,234,567', 'dot'],
    ['1.234.567', 'comma'], ['1,234', 'either'], ['1.234', 'either'], ['0,123', 'comma'], ['1234,567', 'comma'],
    ['1 234,567', 'comma'], ['1234', 'none'], ['1 234', 'none'], ['text', 'none'], ['12,', 'none'],
  ] as const)('%s proves %s', (text, evidence) => {
    expect(decimalEvidence(text)).toBe(evidence)
  })
})

describe('stored numbers', () => {
  it.each([
    [0.1 + 0.2, 2, 30], [1234.5600000000001, 2, 123456], [-19.99, 2, -1999], [1e-7, 2, 0], [4.35 * 100, 2, 43500],
    [1.005, 2, 101], [2.675, 2, 268], [33.3333333333333, 4, 333333], [123456789012.34, 2, 12345678901234],
  ])('%d at scale %d', (n, scale, value) => {
    expect(toScale(fromNumber(n)!, scale)?.value).toBe(value)
  })
  it('refuses what it cannot keep exact', () => {
    expect(fromNumber(1e15)).toBeNull()
    expect(fromNumber(NaN)).toBeNull()
    expect(toScale(fromNumber(999_999_999_999_999)!, 2)).toBeNull()
  })
})

describe('round trips', () => {
  const styles: [DecimalMark, string][] = [['.', ','], [',', '.'], [',', ' '], ['.', "'"], [',', '\u00a0'], ['.', '']]
  it('reads back every number it writes, in every style', async () => {
    await fc.assert(fc.property(fc.integer({ min: -9e12, max: 9e12 }), fc.constantFrom(...styles), (cents, [mark, group]) => {
      const [whole, fraction] = toPlain(cents, 2).replace('-', '').split('.')
      const text = (cents < 0 ? '-' : '') + whole.replace(/\B(?=(\d{3})+$)/g, group) + mark + fraction
      expect(read(text, mark)).toBe(cents)
      if (group) expect(['none', mark === '.' ? 'dot' : 'comma']).toContain(decimalEvidence(text))
    }))
  })
  it('keeps spreadsheet numbers exact', async () => {
    await fc.assert(fc.property(fc.integer({ min: -9e12, max: 9e12 }), (cents) => {
      expect(toScale(fromNumber(cents / 100)!, 2)).toEqual({ value: cents === 0 ? 0 : cents, rounded: false })
    }))
  })
})
