import { findColumns, goesOn, headingsOf, isDate, isNumber } from './columns'
import { fullYear, isoOf, readDate, settle } from './dates'
import { currencyOf, decimalEvidence, parseAmount } from './decimal'
import { labelScores } from './labels'
import { asText, isBlank, isDay, type Cell, type DayOrder, type DecimalMark, type Mapping, type Role, type Sheet, type Workbook } from './types'

export interface Question {
  id: 'dayOrder' | 'decimal' | 'swapped'
  /** A value from the file that can be read in two ways. */
  sample: string
  /** The answer that fits better, if anything hints at one. */
  hint: string | null
}

/** The row that names the columns. Exports often have a title, an address or a period above it. */
export function findHeader(sheet: Sheet): number {
  const { rows } = sheet
  let best = -1
  let bestScore = 0
  const limit = Math.min(rows.length - 1, 40)
  for (let h = 0; h < limit; h++) {
    const cells = rows[h]
    const filled = cells.filter((c) => !isBlank(c))
    if (filled.length < 2 || filled.some((c) => typeof c !== 'string' || isDate(c) || isNumber(c))) continue
    const next = rows.slice(h + 1, h + 9)
    const typed = cells.filter((c, i) => !isBlank(c) && next.some((r) => isDate(r[i]) || isNumber(r[i]))).length
    if (!typed) continue
    let score = typed
    for (const c of filled) score += Math.max(0, ...Object.values(labelScores(String(c))))
    if (score > bestScore * 1.2) {
      best = h
      bestScore = score
    }
  }
  return best >= 0 && goesOn(rows, best) ? best + 1 : best
}

function* cellsOf(sheet: Sheet, mapping: Pick<Mapping, 'header' | 'columns'>, roles: Role[]): Generator<Cell> {
  for (const role of roles) {
    const i = mapping.columns[role]
    if (i !== undefined) for (let r = mapping.header + 1; r < sheet.rows.length; r++) yield sheet.rows[r][i]
  }
}

/** Reads the whole date column to find which number is the day. */
export function findDayOrder(sheet: Sheet, mapping: Pick<Mapping, 'header' | 'columns'>): { order: DayOrder | null; question: Question | null } {
  let dmy = 0
  let mdy = 0
  let open: string | null = null
  const seen: { a: number; b: number; c: number }[] = []
  for (const c of cellsOf(sheet, mapping, ['date', 'valueDate'])) {
    if (typeof c !== 'string') continue
    const w = readDate(c)
    if (!w || 'day' in w) continue
    if (w.a > 12 && w.b <= 12) dmy++
    else if (w.b > 12 && w.a <= 12) mdy++
    else if (w.a !== w.b) open ??= c.trim()
    seen.push(w)
  }
  if (yearFirst(seen)) return { order: 'ymd', question: null }
  if (dmy || mdy) return { order: dmy >= mdy ? 'dmy' : 'mdy', question: null }
  if (!open) return { order: seen.length ? 'dmy' : null, question: null }
  // Statements cover a short, sorted period. The order that gives fewer months is the likelier one.
  const months = (key: 'a' | 'b') => new Set(seen.map((w) => fullYear(w.c) * 12 + w[key])).size
  const hint = months('b') < months('a') ? 'dmy' : months('a') < months('b') ? 'mdy' : null
  return { order: null, question: { id: 'dayOrder', sample: open, hint } }
}

/** In 26/11/30 the year stands first when the last number keeps changing, the first hardly does, and the days then follow each other. */
function yearFirst(seen: { a: number; b: number; c: number }[]): boolean {
  if (seen.length < 3 || seen.some((w) => w.c > 31 || settle(w, 'ymd') === null)) return false
  if (seen.some((w) => w.a > 31)) return true
  const kinds = (key: 'a' | 'c') => new Set(seen.map((w) => w[key])).size
  const turns = (order: DayOrder) => {
    const days = seen.map((w) => settle(w, order))
    if (days.includes(null)) return Infinity
    const steps = days.slice(1).map((d, i) => Math.sign(d! - days[i]!)).filter(Boolean)
    return steps.filter((s, i) => i && s !== steps[i - 1]).length
  }
  const [first, last] = [turns('ymd'), Math.min(turns('dmy'), turns('mdy'))]
  return seen.every((w) => w.a > 9) && kinds('c') > kinds('a') && (first < last || (first === last && kinds('c') > 2 * kinds('a')))
}

/** Reads all amounts to find which mark comes before the cents. */
export function findDecimal(sheet: Sheet, mapping: Pick<Mapping, 'header' | 'columns'>): { decimal: DecimalMark | null; question: Question | null } {
  let dot = 0
  let comma = 0
  let short = false
  const open = new Map<string, string>()
  const currencies = new Set<string>()
  for (const c of cellsOf(sheet, mapping, ['amount', 'debit', 'credit', 'balance', 'fee'])) {
    if (typeof c !== 'string') continue
    const e = decimalEvidence(c)
    if (e === 'dot') dot++
    else if (e === 'comma') comma++
    else if (e === 'either') {
      const mark = c.includes('.') ? '.' : ','
      if (!open.has(mark)) open.set(mark, c.trim())
      if (currencies.size < 5) currencies.add(parseAmount(c, mark)?.currency ?? '')
    } else if (/^\D*[1-9]\d{0,2}\D*$/.test(c)) short = true
  }
  if (dot || comma) return { decimal: dot >= comma ? '.' : ',', question: null }
  if (!open.size) return { decimal: null, question: null }
  const [[mark, sample]] = open
  if (open.size === 1) {
    const heading = headingsOf(sheet, mapping.header)
    // No country that writes in these scripts puts a comma before the cents.
    if (/[\u0590-\u05ff\u0900-\u097f\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(heading.join(''))) return { decimal: '.', question: null }
    for (const c of cellsOf(sheet, mapping, ['currency'])) {
      if (currencies.size > 5) break
      currencies.add(currencyOf(asText(c)) ?? '')
    }
    for (const role of ['amount', 'debit', 'credit', 'balance'] as const) {
      const i = mapping.columns[role]
      for (const w of i === undefined ? [] : (heading[i] ?? '').split(/[^\p{L}\p{Sc}]+/u)) currencies.add(currencyOf(w) ?? '')
    }
    currencies.delete('')
    // Three digits after the mark are thousands where money has two decimals, and beside a number such as 640 without any.
    if ((short || currencies.size) && [...currencies].every((c) => decimalsOf(c) < 3)) return { decimal: mark === '.' ? ',' : '.', question: null }
  }
  return { decimal: null, question: { id: 'decimal', sample, hint: null } }
}

/** How many decimals a currency has. A symbol that several countries share stands for one with two or none. */
const decimalsOf = (currency: string): number =>
  /^[A-Z]{3}$/.test(currency) ? new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2 : 2

/**
 * A spreadsheet set to month-first dates turns 03/04/2026 into 4 March and leaves 26/04/2026 as text.
 * The trace is unmistakable: real dates never pass the 12th, and text dates always do.
 */
export function findSwapped(sheet: Sheet, mapping: Pick<Mapping, 'header' | 'columns'>): Question | null {
  let early = 0
  let text = 0
  let sample = ''
  for (const c of cellsOf(sheet, mapping, ['date'])) {
    if (isDay(c)) {
      const iso = isoOf(c.day)
      if (Number(iso.slice(8)) > 12) return null
      early++
      if (iso.slice(5, 7) !== iso.slice(8)) sample ||= iso
    } else if (typeof c === 'string') {
      const w = readDate(c)
      if (!w || 'day' in w) continue
      if (w.a <= 12 && w.b <= 12) return null
      text++
    }
  }
  return early >= 3 && text >= 3 && sample ? { id: 'swapped', sample, hint: 'yes' } : null
}

export interface Detected {
  mapping: Mapping
  questions: Question[]
}

export function detect(book: Workbook, sheetIndex?: number, header?: number): Detected {
  let sheet = sheetIndex ?? 0
  if (sheetIndex === undefined && book.sheets.length > 1) {
    // The sheet with the most rows that have both a date and an amount.
    let top = -1
    book.sheets.forEach((s, i) => {
      const h = findHeader(s)
      const { columns } = findColumns(s, h)
      const complete = columns.date !== undefined && (columns.amount !== undefined || columns.debit !== undefined)
      const score = (complete ? 1e7 : 0) + s.rows.length - (s.hidden ? 5e6 : 0)
      if (score > top) {
        top = score
        sheet = i
      }
    })
  }
  const page = book.sheets[sheet]
  const at = header ?? findHeader(page)
  const found = findColumns(page, at)
  return finish(page, { sheet, header: at, ...found, dayOrder: null, decimal: null, swapDays: null })
}

/** Fills in the formats of a mapping, and asks where the file leaves them open. */
export function finish(sheet: Sheet, draft: Mapping): Detected {
  const day = findDayOrder(sheet, draft)
  const mark = findDecimal(sheet, draft)
  const swapped = findSwapped(sheet, draft)
  const mapping = { ...draft, dayOrder: draft.dayOrder ?? day.order, decimal: draft.decimal ?? mark.decimal }
  const questions = [
    mapping.swapDays === null ? swapped : null,
    mapping.dayOrder === null ? day.question : null,
    mapping.decimal === null ? mark.question : null,
  ].filter((q) => q !== null)
  return { mapping, questions }
}
