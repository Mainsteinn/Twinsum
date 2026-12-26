import { describe, expect, it } from 'vitest'
import { headingsOf } from '../src/core/columns'
import { dayOf, isoOf, readDate, settle } from '../src/core/dates'
import { decimalEvidence, parseAmount, toPlain } from '../src/core/decimal'
import { detect } from '../src/core/detect'
import { openFile } from '../src/core/load'
import { prepare } from '../src/core/prepare'
import type { Cell, Mapping, Workbook } from '../src/core/types'
import { LAYOUTS } from './layouts'

const TODAY = dayOf(2026, 12, 26)!

/** What the program makes of a file without any help, in one line. */
function reading(book: Workbook): string {
  const { mapping, questions } = detect(book)
  const { entries, scale, findings } = prepare(book, mapping, TODAY)
  const headings = headingsOf(book.sheets[mapping.sheet], mapping.header)
  const name = (i: number) => headings[i] || `column ${i + 1}`
  const days = entries.flatMap((e) => e.day ?? []).sort((a, b) => a - b).map(isoOf)
  return [
    // A spreadsheet drops the last zero of 1,028.480.
    `${entries.length} rows, ${toPlain(entries.reduce((s, e) => s + e.amount, 0), scale).replace(/(\.\d\d)0+$/, '$1')}${days.length ? `, ${days[0]} to ${days[days.length - 1]}` : ''}`,
    ...Object.entries(mapping.columns).map(([role, i]) => `${role}: ${name(i)}`),
    `text: ${mapping.text.map(name).join(' + ')}`,
    ...questions.map((q) => `asks ${q.id}`),
    ...findings.filter((f) => f.level === 'error' || f.level === 'warning').map((f) => f.title),
  ].join('; ')
}

function bytesOf(text: string, encoding?: 'latin1'): Uint8Array {
  if (!encoding) return new TextEncoder().encode(text)
  return Uint8Array.from(text, (c) => (c === '€' ? 0x80 : c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 0x3f))
}

/** The cells as a spreadsheet keeps them once someone has opened the file there: real dates and numbers. */
function retyped(c: Cell, { dayOrder, decimal }: Mapping): Cell {
  if (typeof c !== 'string' || /^\s*0\d+\s*$/.test(c)) return c
  const written = /:/.test(c) || !/[-./ ]/.test(c.trim()) ? null : readDate(c)
  const day = written && settle(written, dayOrder ?? 'dmy')
  if (day !== null) return { day }
  const proof = decimalEvidence(c)
  const a = parseAmount(c, proof === 'dot' ? '.' : proof === 'comma' ? ',' : decimal ?? '.')
  return a && !a.mark && a.digits.length < 16 ? Number(`${a.negative ? '-' : ''}${a.digits}e-${a.decimals}`) : c
}

describe('layouts of banks, payment providers and accounting programs', () => {
  it.each(LAYOUTS)('%s', (_, expected, text, encoding) => {
    const book = openFile(bytesOf(text, encoding))
    expect(reading(book)).toBe(expected)
    const { mapping } = detect(book)
    const typed: Workbook = { ...book, format: 'xlsx', sheets: book.sheets.map((s) => ({ ...s, rows: s.rows.map((r) => r.map((c) => retyped(c, mapping))) })) }
    expect(reading(typed), 'after a spreadsheet has saved it').toBe(expected)
  })
})
