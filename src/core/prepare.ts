import { checkEntries, type Evidence } from './checks'
import { dayIn, habitsOf, headingsOf, type Habits } from './columns'
import { dayOf, isoOf, runOf } from './dates'
import { currencyOf, decimalEvidence, fromNumber, parseAmount, plus, sideOf, toScale, turned, type Amount } from './decimal'
import { CLOSING, currencyIn, DAILY, labelScores, OPENING, outcome, TOTAL, TOTAL_ALONE, TURNOVER } from './labels'
import { cut } from './limits'
import { fold } from './text'
import { asText, isBlank, isDay, isNothing, type Cell, type DecimalMark, type Entry, type Finding, type Mapping, type Row, type Workbook } from './types'

/** More digits than this after the decimal mark come from a calculation, never from a payment. */
const MAX_SCALE = 4

export type SkipReason = 'heading' | 'total' | 'balance' | 'void' | 'no-amount' | 'zero' | 'unreadable'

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
  cells: Row
  day: number | null
  /** What stands in the place of the date when it is no date. */
  undated: string
  amount: Amount
  balance: Amount | null
  currency: string
  reference: string
  text: string
}

export function prepare(book: Workbook, mapping: Mapping, today: number): Prepared {
  const sheet = book.sheets[mapping.sheet]
  const { columns } = mapping
  const line = (i: number) => sheet.lines?.[i] ?? i + 1
  const skipped: Prepared['skipped'] = { heading: [], total: [], balance: [], void: [], 'no-amount': [], zero: [], unreadable: [] }
  const badAmounts: [number, string][] = []
  const badDates: [number, string][] = []
  const noDates: number[] = []
  const pending: number[] = []
  const voids: [number, string][] = []
  const styles: Record<DecimalMark, number[]> = { '.': [], ',': [] }
  const totals: { row: number; amount: Amount; after: number }[] = []
  const drafts: Draft[] = []
  /** A line of its own above a group of rows, such as the name of a supplier. */
  let title = ''
  let opening: Amount | null = null
  let closing: Amount | null = null

  const mark = mapping.decimal ?? '.'
  /** Reads a number the way it proves itself, or the way the column is read when it proves nothing. */
  const amountIn = (c: Cell | undefined, row?: number): Amount | null => {
    if (typeof c === 'number') return fromNumber(c)
    if (typeof c !== 'string') return null
    const proof = decimalEvidence(c)
    const own = proof === 'dot' ? '.' : proof === 'comma' ? ',' : mark
    if (row !== undefined && (proof === 'dot' || proof === 'comma')) styles[own].push(row)
    return parseAmount(c, own)
  }
  const at = (r: Row, i: number | undefined) => (i === undefined ? null : r[i])
  const headings = headingsOf(sheet, mapping.header)
  const habits = habitsOf(sheet.rows.slice(mapping.header + 1), columns, headings)
  /** In a ledger of a bank account the debit side is the money that comes in, and a balance on that side is above zero. */
  const upside = columns.credit !== undefined && (labelScores(headings[columns.credit] ?? '').debit ?? 0) >= 2 ? -1 : 1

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
    const text = joined(mapping.text.map((c) => asText(r[c]).replace(/\s+/g, ' ')))
    const reference = asText(at(r, columns.reference))
    const pair = columns.debit !== undefined || columns.credit !== undefined
    const cells = [...(pair ? [at(r, columns.debit), at(r, columns.credit)] : [at(r, columns.amount)]), at(r, columns.fee)]
    const words = r.filter((c): c is string => typeof c === 'string' && /\p{L}/u.test(c))
    const label = fold(words.join(' '))
    const written = amountIn(at(r, columns.balance), row)
    // Beside two columns of amounts, a letter tells the side of the balance.
    const balance = sided(written, ((pair && habits.side(r)) || sideOf(written)) * upside)

    const brief = label.length < 80
    if (brief && OPENING.test(label)) {
      opening ??= balance ?? amountIn(cells.find((c) => !isNothing(c)), row)
      skipped.balance.push(row)
      continue
    }
    if (brief && CLOSING.test(label)) {
      closing = balance ?? amountIn(cells.find((c) => !isNothing(c)), row)
      skipped.balance.push(row)
      continue
    }
    if (brief && cells.every(isNothing) && DAILY.test(label)) {
      skipped.balance.push(row)
      continue
    }
    const status = columns.status === undefined ? null : outcome(asText(at(r, columns.status)))
    if (status === 'never') {
      skipped.void.push(row)
      voids.push([row, asText(at(r, columns.status))])
      continue
    }
    const day = isDay(dateCell) && mapping.swapDays ? swap(dateCell.day) : dayIn(dateCell, mapping.dayOrder ?? 'dmy')
    const adds = day !== null ? TURNOVER : columns.date === undefined ? TOTAL_ALONE : TOTAL
    if (!reference && words.some((c) => adds.test(fold(c)))) {
      skipped.total.push(row)
      title = ''
      const own = net(cells.map((c) => amountIn(c, row)), pair, habits)
      if (own) totals.push({ row, amount: own, after: drafts.length })
      continue
    }
    if (cells.every(isNothing)) {
      const last = drafts[drafts.length - 1]
      // Long descriptions often run on in the next row.
      if (last && isNothing(dateCell) && text && !reference && isNothing(at(r, columns.balance))) last.text = cut(`${last.text} ${text}`)
      const said = r.filter((c) => !isNothing(c))
      if (said.length === 1) title = asText(said[0])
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
    const amount = net(read, pair, habits, habits.side(r))
    if (!amount) {
      skipped.zero.push(row)
      continue
    }
    if (status === 'pending') pending.push(row)
    drafts.push({
      row, cells: r, day, amount, balance, reference, text: text || title,
      undated: isNothing(dateCell) ? '' : asText(dateCell),
      currency: (currencyOf(asText(at(r, columns.currency))) ?? asText(at(r, columns.currency)).toUpperCase()) || amount.currency,
    })
  }

  const decimals = drafts.map((d) => d.amount.decimals)
  const scale = Math.min(MAX_SCALE, Math.max(2, ...decimals.reduce((s, d) => s.add(d), new Set<number>())))
  const value = (a: Amount | null): number | null => (a && toScale(a, scale)?.value) ?? null
  const entries: Entry[] = []
  const rows: Row[] = []
  const balances: (number | null)[] = []
  const sums = new Map<string, { all: number; since: number; rows: number }>()
  const sumOf = (currency: string) => sums.get(currency) ?? sums.set(currency, { all: 0, since: 0, rows: 0 }).get(currency)!
  for (const d of drafts) {
    const amount = value(d.amount)
    if (amount === null) {
      badAmounts.push([d.row, d.amount.digits])
      skipped.unreadable.push(d.row)
      continue
    }
    const sum = sumOf(d.currency)
    if (columns.date !== undefined && d.day === null) {
      // A sum under a column often has no word beside it, or an unusual one. The sum itself gives it away.
      const size = Math.abs(amount)
      if (!d.undated && !d.reference && entries.length > 1 && (size === Math.abs(sum.all) || (size === Math.abs(sum.since) && (sum.rows > 1 || !d.text)))) {
        skipped.total.push(d.row)
        Object.assign(sum, { since: 0, rows: 0 })
        continue
      }
      if (d.undated) badDates.push([d.row, d.undated])
      else noDates.push(d.row)
    }
    for (const s of new Set([sum, sumOf('')])) {
      s.all += amount
      s.since += amount
      s.rows++
    }
    entries.push({ row: d.row, day: d.day, amount: amount || 0, currency: d.currency, reference: d.reference, text: d.text })
    rows.push(d.cells)
    balances.push(value(d.balance))
  }
  const carried = carryDates(entries, new Set(noDates))
  // One stray blank among coded rows takes the currency of the file.
  const currencies = [...new Set(entries.map((e) => e.currency))]
  const named = currencies.filter(Boolean)
  const money = headings[columns.amount ?? columns.credit ?? columns.debit ?? -1] ?? ''
  const fallback = named.length === 1 ? named[0] : sheet.statement?.currency || currencyIn(money)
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
  const start = () => result.opening ?? balanceBefore(rows, balances, new Set([...Object.values(columns), ...mapping.text]), (c) => value(amountIn(c)))
  const signs = columns.amount !== undefined && result.currencies.length === 1 ? signsOf(entries, balances, start) : null
  result.findings = checkEntries(result, {
    balances,
    totals: totals.map((t) => ({ row: t.row, amount: value(t.amount) ?? 0, after: t.after })),
    badAmounts,
    badDates,
    noDates: noDates.filter((r) => !carried.has(r)),
    carried: [...carried],
    signs,
    pending,
    voids,
    styles,
    longDecimals: drafts.filter((d) => d.amount.decimals > MAX_SCALE).map((d) => d.row),
    lostDigits: columns.reference === undefined ? [] : sheet.rows.flatMap((r, i) => (i > mapping.header && lostDigits(r[columns.reference!]) ? [line(i)] : [])),
    notes: book.notes,
    today,
    hasDates: columns.date !== undefined,
  })
  return result
}

/** A balance on the other side of the account is below zero. */
const sided = (a: Amount | null, side: number): Amount | null => (a && side ? { ...a, negative: a.negative !== side < 0 } : a)

/** In a printed ledger, or a sheet with merged cells, a date stands only beside the first row of its day. Fills it in and returns the rows. */
function carryDates(entries: Entry[], empty: Set<number>): Set<number> {
  const rows = new Set<number>()
  if (empty.size < 2 || empty.size < entries.length * 0.1 || entries[0].day === null) return rows
  const days = entries.flatMap((e) => e.day ?? [])
  const steps = days.slice(1).map((d, i) => Math.sign(d - days[i])).filter(Boolean)
  // Only rows in the order of their dates belong to the date above them.
  if (new Set(steps).size > 1) return rows
  let day = entries[0].day
  for (const e of entries) {
    if (e.day !== null) day = e.day
    else if (empty.has(e.row)) {
      e.day = day
      rows.add(e.row)
    }
  }
  return rows
}

/** Some files hold the balance before each row as well. Returns the one before the first row, which no row above can tell. */
function balanceBefore(rows: Row[], balances: (number | null)[], taken: Set<number>, read: (c: Cell | undefined) => number | null): number | null {
  const width = Math.max(0, ...rows.slice(0, 50).map((r) => r.length))
  for (const upwards of [false, true]) {
    const first = rows.slice(0, 50).map((_, k) => (upwards ? rows.length - 1 - k : k))
    for (let c = 0; c < width; c++) {
      if (taken.has(c)) continue
      const follow = first.filter((i, k) => k && read(rows[i][c]) !== null && read(rows[i][c]) === balances[first[k - 1]]).length
      if (follow > 1 && follow >= (first.length - 1) * 0.9) return read(rows[first[0]][c])
    }
  }
  return null
}

/**
 * Some files write every amount without a sign, and only the balance beside it rises or falls.
 * Turns the amounts that lower it. Null when the file has signs, or no balance that proves them.
 */
function signsOf(entries: Entry[], balances: (number | null)[], start: () => number | null): Evidence['signs'] {
  if (entries.length < 3 || entries.some((e) => e.amount < 0) || balances.includes(null)) return null
  const opening = start()
  const run = runOf(entries.flatMap((e) => e.day ?? []))
  for (const upwards of run ? [run < 0] : [false, true]) {
    const inTime = upwards ? entries.toReversed() : entries
    const steps = (upwards ? balances.toReversed() : balances).map((b, k, all) => (k ? b! - all[k - 1]! : opening === null ? null : b! - opening))
    const proven = inTime.filter((e, k) => Math.abs(steps[k] ?? NaN) === e.amount)
    const out = inTime.filter((e, k) => steps[k] === -e.amount)
    // Where every payment lowers what is left of a debt, the amounts agree among themselves and stay as they are.
    if (proven.length < (entries.length - 1) * 0.95 || !out.length || out.length === proven.length) continue
    for (const e of out) e.amount *= -1
    return { out: out.map((e) => e.row).sort((a, b) => a - b), unsure: opening === null ? inTime[0].row : null }
  }
  return null
}

/** One signed amount from the cells of a row, less the fee. Null when it comes to nothing. `letter` is the mark for in or out beside it. */
function net(read: (Amount | null)[], pair: boolean, habits: Habits, letter = 0): Amount | null {
  const some = (a: Amount | null | undefined): Amount | null => (a && /[1-9]/.test(a.digits) ? a : null)
  const add = (a: Amount | null, b: Amount | null): Amount | null => (a && b ? plus(a, b) ?? a : a ?? b)
  const lessen = (a: Amount | null, minus: boolean) => a && (minus ? a : turned(a))
  const fee = lessen(some(read[pair ? 2 : 1]), habits.feesMinus)
  if (pair) return some(add(add(some(read[1]), lessen(some(read[0]), habits.debitsMinus)), fee))
  let amount = some(read[0])
  // A letter turns the amount: "C -100" takes back a credit. Where the minus is written as well, the letter only repeats it.
  if (amount && letter && !habits.signed) amount = letter < 0 ? turned(amount) : amount
  else if (amount?.mark) amount = { ...amount, negative: amount.mark === 'DR' }
  return some(add(amount, fee))
}

/** Puts the parts of a description together. Exports often repeat a name in two columns, which is said once. */
function joined(parts: string[]): string {
  let kept: string[] = []
  for (const part of parts) {
    const p = part.toLowerCase()
    if (!p || kept.some((k) => k.toLowerCase().includes(p))) continue
    kept = [...kept.filter((k) => !p.includes(k.toLowerCase())), part]
  }
  return kept.join(' ')
}

function swap(day: number): number {
  const [y, m, d] = isoOf(day).split('-').map(Number)
  return dayOf(y, d, m) ?? day
}

/** Long numbers that a spreadsheet stored as 1.23457E+17, which cannot be undone. */
const lostDigits = (c: Cell | undefined): boolean =>
  typeof c === 'number' ? Math.abs(c) >= 1e15 : typeof c === 'string' && !isBlank(c) && /^\d(?:[.,]\d+)?E\+\d{2}$/i.test(c.trim())
