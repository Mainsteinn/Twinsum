import { checkEntries } from './checks'
import { dayOf, fromSerial, isoOf, readDate, settle } from './dates'
import { currencyOf, decimalEvidence, fromNumber, parseAmount, toScale, type Amount } from './decimal'
import { asText, isNothing } from './detect'
import { CLOSING, direction, OPENING, TOTAL, TOTAL_ALONE } from './labels'
import { cut } from './limits'
import { fold } from './text'
import { isBlank, isDay, type Cell, type DecimalMark, type Entry, type Finding, type Mapping, type Row, type Workbook } from './types'

/** More digits than this after the decimal mark come from a calculation, never from a payment. */
const MAX_SCALE = 4

export type SkipReason = 'heading' | 'total' | 'balance' | 'no-amount' | 'zero' | 'unreadable'

export interface Prepared {
  entries: Entry[]
  scale: number
  /** Every row that did not become an entry, by reason, so that none disappears unseen. */
  skipped: Record<SkipReason, number[]>
  findings: Finding[]
  currencies: string[]
  opening: number | null
  closing: number | null
}

interface Draft {
  row: number
  day: number | null
  amount: Amount
  sign: 1 | -1
  balance: Amount | null
  currency: string
  reference: string
  text: string
}

export function prepare(book: Workbook, mapping: Mapping, today: number): Prepared {
  const sheet = book.sheets[mapping.sheet]
  const { columns } = mapping
  const line = (i: number) => sheet.lines?.[i] ?? i + 1
  const skipped: Prepared['skipped'] = { heading: [], total: [], balance: [], 'no-amount': [], zero: [], unreadable: [] }
  const badAmounts: [number, string][] = []
  const badDates: [number, string][] = []
  const noDates: number[] = []
  const styles: Record<DecimalMark, number[]> = { '.': [], ',': [] }
  const totals: { row: number; amount: Amount; after: number }[] = []
  const drafts: Draft[] = []
  let opening: Amount | null = null
  let closing: Amount | null = null

  const mark = mapping.decimal ?? '.'
  /** Reads a number the way it proves itself, or the way the column is read when it proves nothing. */
  const amountIn = (c: Cell | undefined, row: number): Amount | null => {
    if (typeof c === 'number') return fromNumber(c)
    if (typeof c !== 'string') return null
    const proof = decimalEvidence(c)
    const own = proof === 'dot' ? '.' : proof === 'comma' ? ',' : mark
    if (proof === 'dot' || proof === 'comma') styles[own].push(row)
    return parseAmount(c, own)
  }
  const dayIn = (c: Cell | undefined): number | null => {
    if (isDay(c)) return mapping.swapDays ? swap(c.day) : c.day
    if (typeof c === 'number') return c > 19_000_000 ? dayIn(String(c)) : c > 10_000 && c < 110_000 ? fromSerial(c) : null
    if (typeof c !== 'string') return null
    const w = readDate(c)
    return w && settle(w, mapping.dayOrder ?? 'dmy')
  }
  const at = (r: Row, i: number | undefined) => (i === undefined ? null : r[i])
  const debits = columns.debit === undefined ? [] : sheet.rows.slice(mapping.header + 1).map((r) => r[columns.debit!]).filter((c) => !isNothing(c))
  // Some files already write a minus in the debit column.
  const debitsSigned = debits.length > 0 && debits.every((c) => /^\s*[-(\u2212]|^[0.,]*$/.test(String(c)))

  for (let i = 0; i <= mapping.header; i++) skipped.heading.push(line(i))
  const heading = mapping.header >= 0 ? JSON.stringify(sheet.rows[mapping.header]) : ''
  for (let i = mapping.header + 1; i < sheet.rows.length; i++) {
    const r = sheet.rows[i]
    const row = line(i)
    if (JSON.stringify(r) === heading) {
      skipped.heading.push(row)
      continue
    }
    const dateCell = at(r, columns.date)
    const text = mapping.text.map((c) => asText(r[c])).filter(Boolean).join(' ').replace(/\s+/g, ' ')
    const reference = asText(at(r, columns.reference))
    const pair = columns.debit !== undefined || columns.credit !== undefined
    const cells = pair ? [at(r, columns.debit), at(r, columns.credit)] : [at(r, columns.amount)]
    const label = fold(r.filter((c): c is string => typeof c === 'string' && /\p{L}/u.test(c)).join(' '))
    const balance = amountIn(at(r, columns.balance), row)

    if (OPENING.test(label) && label.length < 80) {
      opening ??= balance ?? amountIn(cells.find((c) => !isNothing(c)), row)
      skipped.balance.push(row)
      continue
    }
    if (CLOSING.test(label) && label.length < 80) {
      closing = balance ?? amountIn(cells.find((c) => !isNothing(c)), row)
      skipped.balance.push(row)
      continue
    }
    const day = dayIn(dateCell)
    if (day === null && !reference && r.some((c) => typeof c === 'string' && (columns.date === undefined ? TOTAL_ALONE : TOTAL).test(fold(c)))) {
      skipped.total.push(row)
      const own = net(cells.map((c) => amountIn(c, row)), pair, debitsSigned)
      if (own) totals.push({ row, amount: own.amount, after: drafts.length })
      continue
    }
    if (cells.every(isNothing)) {
      const last = drafts[drafts.length - 1]
      // Long descriptions often run on in the next row.
      if (last && isNothing(dateCell) && text && !reference && isNothing(at(r, columns.balance))) last.text = cut(`${last.text} ${text}`)
      skipped['no-amount'].push(row)
      continue
    }
    const read = cells.map((c) => (isNothing(c) ? null : amountIn(c, row)))
    const bad = cells.find((c, k) => !isNothing(c) && !read[k])
    if (bad !== undefined) {
      badAmounts.push([row, isDay(bad) ? isoOf(bad.day) : String(bad)])
      skipped.unreadable.push(row)
      continue
    }
    const move = net(read, pair, debitsSigned)
    if (!move) {
      skipped.zero.push(row)
      continue
    }
    const way = direction(asText(at(r, columns.direction))) || (move.amount.mark === 'DR' ? -1 : move.amount.mark === 'CR' ? 1 : 0)
    if (way) {
      move.amount = { ...move.amount, negative: false }
      move.sign = way as 1 | -1
    }
    if (columns.date !== undefined && day === null) {
      if (isNothing(dateCell)) noDates.push(row)
      else badDates.push([row, isDay(dateCell) ? '' : String(dateCell)])
    }
    drafts.push({
      row, day, amount: move.amount, sign: move.sign, balance, reference, text,
      currency: currencyOf(asText(at(r, columns.currency))) ?? asText(at(r, columns.currency)).toUpperCase() ?? '',
    })
    const last = drafts[drafts.length - 1]
    last.currency ||= move.amount.currency
  }

  const decimals = drafts.map((d) => d.amount.decimals)
  const scale = Math.min(MAX_SCALE, Math.max(2, ...decimals.reduce((s, d) => s.add(d), new Set<number>())))
  const value = (a: Amount | null, sign: 1 | -1 = 1): number | null => {
    const v = a && toScale(a, scale)
    return v ? v.value * sign : null
  }
  const entries: Entry[] = []
  const balances: (number | null)[] = []
  for (const d of drafts) {
    const amount = value(d.amount, d.sign)
    if (amount === null) {
      badAmounts.push([d.row, d.amount.digits])
      skipped.unreadable.push(d.row)
      continue
    }
    entries.push({ row: d.row, day: d.day, amount: amount || 0, currency: d.currency, reference: d.reference, text: d.text })
    balances.push(value(d.balance))
  }
  // One stray blank among coded rows takes the currency of the file.
  const currencies = [...new Set(entries.map((e) => e.currency))]
  const named = currencies.filter(Boolean)
  const fallback = named.length === 1 ? named[0] : sheet.statement?.currency ?? ''
  if (currencies.includes('') && fallback) for (const e of entries) e.currency ||= fallback

  const bank = sheet.statement
  const bankValue = (n: number | undefined) => (n === undefined ? null : value(fromNumber(n)))
  const result: Prepared = {
    entries,
    scale,
    skipped,
    findings: [],
    currencies: [...new Set(entries.map((e) => e.currency))].sort(),
    opening: bankValue(bank?.opening?.amount) ?? value(opening),
    closing: bankValue(bank?.closing?.amount) ?? value(closing),
  }
  result.findings = checkEntries(result, {
    balances,
    totals: totals.map((t) => ({ row: t.row, amount: value(t.amount) ?? 0, after: t.after })),
    badAmounts,
    badDates,
    noDates,
    styles,
    longDecimals: drafts.filter((d) => d.amount.decimals > MAX_SCALE).map((d) => d.row),
    lostDigits: columns.reference === undefined ? [] : sheet.rows.flatMap((r, i) => (i > mapping.header && lostDigits(r[columns.reference!]) ? [line(i)] : [])),
    notes: book.notes,
    today,
    hasDates: columns.date !== undefined,
  })
  return result
}

/** One signed amount from an amount cell, or from a debit and a credit cell. Null when it comes to nothing. */
function net(read: (Amount | null)[], pair: boolean, debitsSigned: boolean): { amount: Amount; sign: 1 | -1 } | null {
  const some = (a: Amount | null): a is Amount => a !== null && /[1-9]/.test(a.digits)
  if (!pair) return some(read[0]) ? { amount: read[0], sign: 1 } : null
  const [debit, credit] = read
  if (some(credit) && !some(debit)) return { amount: credit, sign: 1 }
  if (some(debit) && !some(credit)) return { amount: debit, sign: debitsSigned ? 1 : -1 }
  if (!some(debit) || !some(credit)) return null
  const scale = Math.max(debit.decimals, credit.decimals)
  const c = toScale(credit, scale)
  const d = toScale(debit, scale)
  if (!c || !d) return null
  const difference = c.value + (debitsSigned ? d.value : -d.value)
  if (!difference) return null
  return { amount: { ...credit, negative: difference < 0, digits: String(Math.abs(difference)), decimals: scale }, sign: 1 }
}

function swap(day: number): number {
  const [y, m, d] = isoOf(day).split('-').map(Number)
  return dayOf(y, d, m) ?? day
}

/** Long numbers that a spreadsheet stored as 1.23457E+17, which cannot be undone. */
const lostDigits = (c: Cell | undefined): boolean =>
  typeof c === 'number' ? Math.abs(c) >= 1e15 : typeof c === 'string' && !isBlank(c) && /^\d(?:[.,]\d+)?E\+\d{2}$/i.test(c.trim())
