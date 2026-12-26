import { isoOf, readDate } from './dates'
import { currencyOf, decimalEvidence, parseAmount } from './decimal'
import { direction, labelScores } from './labels'
import { isBlank, isDay, type Cell, type DayOrder, type DecimalMark, type Mapping, type Role, type Row, type Sheet, type Workbook } from './types'

export interface Question {
  id: 'dayOrder' | 'decimal' | 'swapped'
  /** A value from the file that can be read in two ways. */
  sample: string
  /** The answer that fits better, if anything hints at one. */
  hint: string | null
}

export interface Column {
  index: number
  heading: string
  filled: number
  days: number
  numbers: number
  /** Share of filled cells that look like a day, a number and so on. */
  distinct: number
  fractions: number
  negatives: number
  sample: string
}

export const asText = (c: Cell | undefined): string => (c == null || isDay(c) ? '' : String(c).trim())

/** A dash or "n/a" is how people write "nothing". */
export const isNothing = (c: Cell | undefined): boolean => isBlank(c) || (typeof c === 'string' && /^\s*([-–—.*]+|n\/?a|null|nil|none)\s*$/i.test(c))

export const isNumber = (c: Cell | undefined): boolean => {
  if (typeof c === 'number') return true
  if (typeof c !== 'string') return false
  const s = c.trim()
  // A leading zero or a very long run of digits is an identifier.
  if (/^0\d+$/.test(s) || /^\d{12,}$/.test(s)) return false
  return parseAmount(s, '.') !== null || parseAmount(s, ',') !== null
}

export const isDate = (c: Cell | undefined): boolean => isDay(c) || (typeof c === 'string' && readDate(c) !== null)

/** Up to `count` rows spread over the whole sheet, so a long file is judged by more than its first page. */
function spread(rows: Row[], from: number, count = 400): Row[] {
  const n = rows.length - from
  if (n <= count) return rows.slice(from)
  const head = rows.slice(from, from + count / 2)
  const step = (n - count / 2) / (count / 2)
  for (let i = 0; i < count / 2; i++) head.push(rows[Math.floor(from + count / 2 + i * step)])
  return head
}

export function describeColumns(sheet: Sheet, header: number): Column[] {
  const rows = spread(sheet.rows, header + 1)
  const width = Math.min(Math.max(0, ...rows.map((r) => r.length), sheet.rows[header]?.length ?? 0), 200)
  return Array.from({ length: width }, (_, index) => {
    const cells = rows.map((r) => r[index]).filter((c) => !isNothing(c))
    const seen = new Set(cells.map((c) => (isDay(c) ? c.day : String(c))))
    const first = cells[0]
    return {
      index,
      heading: header >= 0 ? asText(sheet.rows[header][index]) : '',
      filled: cells.length,
      days: cells.length ? cells.filter(isDate).length / cells.length : 0,
      numbers: cells.length ? cells.filter(isNumber).length / cells.length : 0,
      distinct: cells.length ? seen.size / cells.length : 0,
      fractions: cells.filter((c) => /[.,]\d{1,2}$/.test(String(c))).length,
      negatives: cells.filter((c) => /^\s*[-(\u2212]|-\s*$/.test(String(c))).length,
      sample: first === undefined || isDay(first) ? '' : String(first),
    }
  })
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
  return best
}

/** Finds what each column holds, from its heading and from its content. */
export function findColumns(sheet: Sheet, header: number): Pick<Mapping, 'columns' | 'text'> {
  const all = describeColumns(sheet, header)
  const scores = all.map((c) => labelScores(c.heading))
  const columns: Partial<Record<Role, number>> = {}
  const taken = new Set<number>()
  const take = (role: Role, index: number | undefined) => {
    if (index === undefined) return
    columns[role] = index
    taken.add(index)
  }
  /** The best free column for a role; a known heading wins over a similar one, and the first wins a tie. */
  const pick = (role: Role | 'text', fits: (c: Column) => boolean, least = 1): number | undefined => {
    let found: number | undefined
    let top = least - 0.5
    all.forEach((c, i) => {
      const s = (scores[i][role] ?? 0) - ((scores[i].other ?? 0) > (scores[i][role] ?? 0) ? 1.5 : 0)
      if (!taken.has(i) && s > top && fits(c)) {
        found = i
        top = s
      }
    })
    return found
  }
  const isDays = (c: Column) => c.filled > 0 && c.days >= 0.6
  const isNumbers = (c: Column) => c.filled > 0 && c.numbers >= 0.6 && c.days < 0.6
  const maybeNumbers = (c: Column) => c.filled === 0 || isNumbers(c)

  take('date', pick('date', isDays) ?? all.find(isDays)?.index)
  take('valueDate', pick('valueDate', isDays))

  const balance = pick('balance', isNumbers)
  if (balance !== undefined) taken.add(balance)
  const debit = pick('debit', maybeNumbers, 2)
  const credit = pick('credit', maybeNumbers, 2)
  let amount = pick('amount', isNumbers)
  const both = debit !== undefined && credit !== undefined && debit !== credit
  // A full amount column beside debit and credit is usually the same figure without its sign.
  if (both) {
    take('debit', debit)
    take('credit', credit)
  } else {
    const free = (c: Column) => !taken.has(c.index) && isNumbers(c) && !scores[c.index].other
    amount ??= pick('debit', isNumbers, 2) ?? pick('credit', isNumbers, 2) ??
      all.filter(free).sort((a, b) => b.negatives - a.negatives || b.fractions - a.fractions || a.index - b.index)[0]?.index
    take('amount', amount)
  }
  if (balance !== undefined) columns.balance = balance
  else {
    const found = all.find((c) => !taken.has(c.index) && isNumbers(c) && runsOn(sheet, header, columns, c.index))
    take('balance', found?.index)
  }

  const rows = spread(sheet.rows, header + 1)
  const share = (i: number, test: (s: string) => boolean) => {
    const cells = rows.map((r) => asText(r[i])).filter(Boolean)
    return cells.length ? cells.filter(test).length / cells.length : 0
  }
  const codes = all.filter((c) => !taken.has(c.index) && c.filled > 0)
  take('currency', codes.find((c) => share(c.index, (s) => s.length <= 4 && currencyOf(s) !== null) > 0.9)?.index)
  if (!both) {
    take('direction', codes.find((c) => !taken.has(c.index) && share(c.index, (s) => direction(s) !== 0) > 0.95)?.index)
  }
  const wordy = (c: Column) => c.filled > 0 && c.days < 0.6
  take('reference', pick('reference', wordy) ??
    all.find((c) => !taken.has(c.index) && wordy(c) && !scores[c.index].text && !scores[c.index].other && c.distinct > 0.9 &&
      share(c.index, (s) => /\d/.test(s) && s.length <= 24 && !/\s\S+\s/.test(s)) > 0.9 && c.numbers < 1)?.index)

  const isText = (c: Column) => !taken.has(c.index) && c.filled > 0 && c.days < 0.6 && c.numbers < 0.6
  let text = all.filter((c) => isText(c) && (scores[c.index].text ?? 0) >= 1).map((c) => c.index)
  if (!text.length) {
    const longest = all.filter((c) => isText(c) && !scores[c.index].other)
      .sort((a, b) => share(b.index, (s) => s.length > 10) - share(a.index, (s) => s.length > 10))[0]
    if (longest) text = [longest.index]
  }
  return { columns, text }
}

/** Whether a column adds up as the running balance of the amounts beside it. */
function runsOn(sheet: Sheet, header: number, columns: Mapping['columns'], at: number): boolean {
  const value = (r: Row, i: number | undefined) => {
    const c = i === undefined ? null : r[i]
    if (typeof c === 'number') return c
    if (typeof c !== 'string') return 0
    const a = parseAmount(c, decimalEvidence(c) === 'comma' ? ',' : '.')
    return a ? Number(`${a.negative ? '-' : ''}${a.digits}e-${a.decimals}`) : 0
  }
  const rows = sheet.rows.slice(header + 1, header + 40)
  let good = 0
  for (let i = 1; i < rows.length; i++) {
    const move = columns.amount !== undefined ? value(rows[i], columns.amount) : value(rows[i], columns.credit) - value(rows[i], columns.debit)
    const before = columns.amount !== undefined ? value(rows[i - 1], columns.amount) : value(rows[i - 1], columns.credit) - value(rows[i - 1], columns.debit)
    const step = value(rows[i], at) - value(rows[i - 1], at)
    if (Math.abs(step) > 0.004 && (Math.abs(Math.abs(step) - Math.abs(move)) < 0.005 || Math.abs(Math.abs(step) - Math.abs(before)) < 0.005)) good++
  }
  return rows.length > 3 && good >= (rows.length - 1) * 0.7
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
  const seen: { a: number; b: number; year: number }[] = []
  for (const c of cellsOf(sheet, mapping, ['date', 'valueDate'])) {
    if (typeof c !== 'string') continue
    const w = readDate(c)
    if (!w || 'day' in w) continue
    if (w.a > 12 && w.b <= 12) dmy++
    else if (w.b > 12 && w.a <= 12) mdy++
    else if (w.a !== w.b) open ??= c.trim()
    seen.push(w)
  }
  if (dmy || mdy) return { order: dmy >= mdy ? 'dmy' : 'mdy', question: null }
  if (!open) return { order: seen.length ? 'dmy' : null, question: null }
  // Statements cover a short, sorted period. The order that gives fewer months is the likelier one.
  const months = (key: 'a' | 'b') => new Set(seen.map((w) => w.year * 12 + w[key])).size
  const hint = months('b') < months('a') ? 'dmy' : months('a') < months('b') ? 'mdy' : null
  return { order: null, question: { id: 'dayOrder', sample: open, hint } }
}

/** Reads all amounts to find which mark comes before the cents. */
export function findDecimal(sheet: Sheet, mapping: Pick<Mapping, 'header' | 'columns'>): { decimal: DecimalMark | null; question: Question | null } {
  let dot = 0
  let comma = 0
  let open: string | null = null
  for (const c of cellsOf(sheet, mapping, ['amount', 'debit', 'credit', 'balance'])) {
    if (typeof c !== 'string') continue
    const e = decimalEvidence(c)
    if (e === 'dot') dot++
    else if (e === 'comma') comma++
    else if (e === 'either') open ??= c.trim()
  }
  if (dot || comma) return { decimal: dot >= comma ? '.' : ',', question: null }
  if (!open) return { decimal: null, question: null }
  return { decimal: null, question: { id: 'decimal', sample: open, hint: null } }
}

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
