import { describe, expect, it } from 'vitest'
import { dayOf, fromSerial, isoOf, readDate, settle } from '../src/core/dates'
import type { DayOrder } from '../src/core/types'

const iso = (s: string, order: DayOrder = 'dmy') => {
  const w = readDate(s)
  const d = w && settle(w, order)
  return d === null ? null : isoOf(d)
}

describe('written dates', () => {
  it.each<[string, DayOrder, string | null]>([
    ['2026-12-26', 'dmy', '2026-12-26'],
    ['2026/12/6', 'dmy', '2026-12-06'],
    ['2026.12.26.', 'dmy', '2026-12-26'],
    ['2026. 12. 26.', 'dmy', '2026-12-26'],
    ['20261226', 'mdy', '2026-12-26'],
    ['26122026', 'dmy', '2026-12-26'],
    ['26/12/2026', 'dmy', '2026-12-26'],
    ['26.12.26', 'dmy', '2026-12-26'],
    ['12/26/2026', 'mdy', '2026-12-26'],
    ['03/04/2026', 'dmy', '2026-04-03'],
    ['03/04/2026', 'mdy', '2026-03-04'],
    ['26-12-1999', 'dmy', '1999-12-26'],
    ['26/12/99', 'dmy', '1999-12-26'],
    ['2026-12-26T23:59:59Z', 'dmy', '2026-12-26'],
    ['2026-12-26 23:59:59.123+03:00', 'dmy', '2026-12-26'],
    ['12/26/2026 2:05:11 PM', 'mdy', '2026-12-26'],
    ['26.12.2026 14.05', 'dmy', '2026-12-26'],
    ['26.12.2026, 14:05', 'dmy', '2026-12-26'],
    ['26 Dec 2026', 'mdy', '2026-12-26'],
    ['26-DEC-26', 'mdy', '2026-12-26'],
    ['Dec 26, 2026', 'dmy', '2026-12-26'],
    ['December 26th, 2026', 'dmy', '2026-12-26'],
    ['Sat, 26 Dec 2026', 'dmy', '2026-12-26'],
    ['26 Aralık 2026', 'dmy', '2026-12-26'],
    ['26 ARALIK 2026', 'dmy', '2026-12-26'],
    ['5 Şub 2026', 'dmy', '2026-02-05'],
    ['26 déc. 2026', 'dmy', '2026-12-26'],
    ['26. Dezember 2026', 'dmy', '2026-12-26'],
    ['3 März 2026', 'dmy', '2026-03-03'],
    ['26 de diciembre de 2026', 'dmy', '2026-12-26'],
    ['26 grudnia 2026', 'dmy', '2026-12-26'],
    ['26 декабря 2026', 'dmy', '2026-12-26'],
    ['2026年12月26日', 'dmy', '2026-12-26'],
    ['2026년 12월 26일', 'dmy', '2026-12-26'],
    ['31/02/2026', 'dmy', null],
    ['13/13/2026', 'dmy', null],
    ['1,234.56', 'dmy', null],
    ['INV-2026-12', 'dmy', null],
    ['Invoice 26 Dec', 'dmy', null],
    ['12345', 'dmy', null],
    ['', 'dmy', null],
  ])('%s as %s', (text, order, expected) => {
    expect(iso(text, order)).toBe(expected)
  })
})

it('knows spreadsheet day numbers', () => {
  expect(isoOf(fromSerial(46382.75))).toBe('2026-12-26')
  expect(dayOf(1970, 1, 1)).toBe(0)
  expect(dayOf(2025, 2, 29)).toBeNull()
})
