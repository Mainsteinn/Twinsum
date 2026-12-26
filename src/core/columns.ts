import { fromSerial, readDate, runOf, settle } from './dates'
import { currencyOf, decimalEvidence, parseAmount, sideOf } from './decimal'
import { CLOSING, currencyIn, isInternal, isTax, labelScores, leaning, OPENING, outcome, sidesIn, TOTAL, type Label } from './labels'
import { fold } from './text'
import { asText, isBlank, isDay, isNothing, type Cell, type DayOrder, type DecimalMark, type Mapping, type Role, type Row, type Sheet } from './types'

export interface Column {
  index: number
  heading: string
  filled: number
  /** Shares of the filled cells that are a day, a number, and different from each other. */
  days: number
  numbers: number
  distinct: number
  /** The share of the value that comes up most. */
  common: number
  fractions: number
  negatives: number
  sample: string
}

type Columns = Mapping['columns']

export const isNumber = (c: Cell | undefined): boolean => {
  if (typeof c === 'number') return true
  if (typeof c !== 'string') return false
  const s = c.trim()
  // A leading zero or a very long run of digits is an identifier.
  if (/^0\d+$/.test(s) || /^\d{12,}$/.test(s)) return false
  return parseAmount(s, '.') !== null || parseAmount(s, ',') !== null
}

/** 20261130 is a day as well, also when a spreadsheet keeps it as a number. */
export const isDate = (c: Cell | undefined): boolean => isDay(c) || (typeof c === 'string' && readDate(c) !== null) || (typeof c === 'number' && c > 19e6 && readDate(String(c)) !== null)
/** A day as spreadsheets count them inside, which comes to light when a date loses its format. */
const isSerial = (s: string): boolean => /^[3-6]\d{4}(\.\d+)?$/.test(s)

/** The day in a cell of a date column, in any of the ways that files keep one. */
export function dayIn(c: Cell | undefined, order: DayOrder): number | null {
  if (isDay(c)) return c.day
  if (typeof c === 'number') return c > 19e6 ? dayIn(String(c), order) : c > 10_000 && c < 110_000 ? fromSerial(c) : null
  if (typeof c !== 'string') return null
  if (/^\d{5}(\.\d+)?$/.test(c.trim())) return dayIn(Number(c), order)
  const w = readDate(c)
  return w && settle(w, order)
}

const isMinus = (c: Cell | undefined): boolean => (typeof c === 'number' ? c < 0 : /^[^\d]*[-(\u2212]|\d\s*[-\u2212]\s*$/.test(asText(c)))
const isAmount = (c: Cell | undefined): boolean => !isNothing(c) && /[1-9]/.test(String(c))

/** Up to `count` rows spread over the whole sheet, so a long file is judged by more than its first page. */
function spread(rows: Row[], from: number, count = 400): Row[] {
  const n = rows.length - from
  if (n <= count) return rows.slice(from)
  const head = rows.slice(from, from + count / 2)
  const step = (n - count / 2) / (count / 2)
  for (let i = 0; i < count / 2; i++) head.push(rows[Math.floor(from + count / 2 + i * step)])
  return head
}

/** Leaves out repeated headings, section titles, balances and totals, which would blur what a column holds. */
function onlyEntries(rows: Row[], headings: Row | undefined): Row[] {
  const again = JSON.stringify(headings)
  const sums = (c: Cell) => {
    if (typeof c !== 'string' || c.length > 80 || !/\p{L}/u.test(c)) return false
    const s = fold(c)
    return TOTAL.test(s) || OPENING.test(s) || CLOSING.test(s)
  }
  // Some ledgers mark a subtotal with nothing but a star in front.
  const starred = (r: Row) => /^\*+$/.test(asText(r.find((c) => !isBlank(c))))
  const good = rows.filter((r) => r.filter((c) => !isNothing(c)).length > 1 && !starred(r) && !r.some(sums) && JSON.stringify(r) !== again)
  return good.length ? good : rows
}

const isTitle = (r: Row | undefined): boolean => !!r && r.filter((c) => !isBlank(c)).length > 1 && r.every((c) => isBlank(c) || (typeof c === 'string' && !isDate(c) && !isNumber(c)))

/** Whether the headings go on in the next row, as "Debit" and "Credit" do under a wider "Amount". */
export function goesOn(rows: Row[], header: number): boolean {
  const [upper, lower] = [rows[header], rows[header + 1]]
  if (!isTitle(upper) || !isTitle(lower)) return false
  const names = lower.map(asText)
  const known = names.filter((n) => Math.max(0, ...Object.values(labelScores(n))) >= 2).length
  return known > 1 && known * 2 >= names.filter(Boolean).length && names.some((n, i) => n && isBlank(upper[i])) && upper.some((c, i) => !isBlank(c) && !names[i])
}

/** Where the headings begin, which is one row higher when they take up two. */
export const headingsFrom = (sheet: Sheet, header: number): number => (header > 0 && goesOn(sheet.rows, header - 1) ? header - 1 : header)

/** The heading of each column. A gap is filled from the row above, when the headings take up two. */
export function headingsOf(sheet: Sheet, header: number): string[] {
  if (header < 0) return []
  const above = sheet.rows[headingsFrom(sheet, header)]
  const own = sheet.rows[header]
  return Array.from({ length: Math.max(own.length, above.length) }, (_, i) => asText(own[i]) || asText(above[i]))
}

const sampleOf = (sheet: Sheet, header: number): Row[] => onlyEntries(spread(sheet.rows, header + 1), sheet.rows[header])

export function describeColumns(sheet: Sheet, header: number, rows = sampleOf(sheet, header)): Column[] {
  const headings = headingsOf(sheet, header)
  const width = Math.min(Math.max(headings.length, ...rows.map((r) => r.length)), 200)
  return Array.from({ length: width }, (_, index) => {
    const cells = rows.map((r) => r[index]).filter((c) => !isNothing(c))
    const seen = new Map<string | number, number>()
    for (const c of cells) {
      const value = isDay(c) ? c.day : String(c)
      seen.set(value, (seen.get(value) ?? 0) + 1)
    }
    const share = (test: (c: Cell | undefined) => boolean) => (cells.length ? cells.filter(test).length / cells.length : 0)
    const first = cells[0]
    return {
      index,
      heading: headings[index] ?? '',
      filled: cells.length,
      days: share(isDate),
      numbers: share(isNumber),
      distinct: cells.length ? seen.size / cells.length : 0,
      common: cells.length ? Math.max(...seen.values()) / cells.length : 0,
      fractions: cells.filter((c) => /[.,]\d{1,2}$/.test(String(c))).length,
      negatives: cells.filter(isMinus).length,
      sample: first === undefined || isDay(first) ? '' : String(first),
    }
  })
}

/** How a file marks money out: with a minus of its own, or only with the column or the letter beside it. */
export interface Habits {
  /** The debit column already carries a minus. */
  debitsMinus: boolean
  /** The amounts carry their own sign, so the letter beside them adds nothing. */
  signed: boolean
  /** The fee column already carries a minus. */
  feesMinus: boolean
  /** What the letter in a row says: 1 for money in, -1 for money out, 0 for nothing. */
  side: (r: Row) => number
}

function* textsOf(rows: Row[], index: number): Generator<string> {
  for (const r of rows) yield asText(r[index])
}

export function habitsOf(rows: Row[], columns: Columns, headings: string[]): Habits {
  const { direction } = columns
  const says = direction === undefined ? null : sidesIn(textsOf(rows, direction), headings[direction] ?? '')
  const side = (r: Row) => (says ? says(asText(r[direction!])) : 0)
  let debits = 0
  let debitsMinus = 0
  let out = 0
  let fees = 0
  for (const r of rows) {
    if (columns.debit !== undefined && isAmount(r[columns.debit])) {
      debits++
      if (isMinus(r[columns.debit])) debitsMinus++
    }
    if (columns.amount !== undefined && isAmount(r[columns.amount]) && side(r) < 0) {
      out += isMinus(r[columns.amount]) ? 1 : -1
    }
    if (columns.fee !== undefined && isAmount(r[columns.fee])) fees += isMinus(r[columns.fee]) ? 1 : -1
  }
  return { debitsMinus: debits > 0 && debitsMinus === debits, signed: out > 0, feesMinus: fees > 0, side }
}

/** Less than half a cent, which is all that adding in binary fractions can be off by. */
const CENT = 0.005

/**
 * Follows a running balance with a set of amounts. `share` tells how many of its steps have the size of the amounts,
 * and `sign` whether it rises (1) or falls (-1) with money in, or 0 when the signs do not fit.
 */
function follow(balance: (number | null)[], moves: number[], apart: string[]): { share: number; sign: number; upwards: boolean } {
  let best = { share: 0, sign: 0, upwards: false }
  for (const upwards of [false, true]) {
    let steps = 0
    let [rises, falls, size] = [0, 0, 0]
    const last = new Map<string, { balance: number | null; moved: number }>()
    for (let k = 0; k < balance.length; k++) {
      const i = upwards ? balance.length - 1 - k : k
      const s = last.get(apart[i]) ?? { balance: null, moved: 0 }
      last.set(apart[i], s)
      s.moved += moves[i]
      const now = balance[i]
      if (now === null) continue
      const step = s.balance === null ? null : now - s.balance
      const { moved } = s
      s.balance = now
      s.moved = 0
      if (step === null || (Math.abs(step) < CENT && Math.abs(moved) < CENT)) continue
      steps++
      if (Math.abs(step - moved) < CENT) rises++
      if (Math.abs(step + moved) < CENT) falls++
      if (Math.abs(Math.abs(step) - Math.abs(moved)) < CENT) size++
      if (steps - size > balance.length * 0.3) break
    }
    if (steps < 2 || size / steps <= best.share) continue
    best = { share: size / steps, sign: rises >= steps * PROOF ? 1 : falls >= steps * PROOF ? -1 : 0, upwards }
  }
  return best
}
/** The share of steps that must fit. Rows sorted by something else, or missing, break a few. */
const PROOF = 0.7

/** Finds what each column holds: from its heading, from its content and, where there is one, from the running balance. */
export function findColumns(sheet: Sheet, header: number): Pick<Mapping, 'columns' | 'text'> {
  const rows = sampleOf(sheet, header)
  const all = describeColumns(sheet, header, rows)
  const headings = all.map((c) => c.heading)
  const scores = headings.map(labelScores)
  const columns: Columns = {}
  const taken = new Set<number>()
  const take = (role: Role, index: number | undefined) => {
    if (index === undefined) return
    columns[role] = index
    taken.add(index)
  }
  const free = (c: Column) => !taken.has(c.index)
  const score = (c: Column, role: Label) => {
    const own = scores[c.index][role] ?? 0
    return own - ((scores[c.index].other ?? 0) > own ? 1.5 : 0)
  }
  /** A known heading counts most, then how full the column is. */
  const rank = (c: Column, role: Label) => score(c, role) + (0.4 * c.filled) / Math.max(rows.length, 1)
  /** The best free column for a role. The first wins a tie. */
  const pick = (role: Label, fits: (c: Column) => boolean, least = 1): number | undefined =>
    all.filter((c) => free(c) && score(c, role) >= least && fits(c)).sort((x, y) => rank(y, role) - rank(x, role))[0]?.index
  const share = (c: Column, test: (s: string) => boolean) => {
    const cells = rows.map((r) => asText(r[c.index])).filter(Boolean)
    return cells.length ? cells.filter(test).length / cells.length : 0
  }
  const isDays = (c: Column) => c.filled > 0 && c.days >= 0.6
  const isNumbers = (c: Column) => c.filled > 0 && c.numbers >= 0.6 && c.days < 0.6
  const isWords = (c: Column) => c.filled > 0 && c.numbers < 0.6 && c.days < 0.6
  /** The name of the account holder in every row tells no row from another. */
  const varies = (c: Column) => c.filled < 3 || c.distinct * c.filled > 1.5

  take('date', pick('date', isDays) ?? all.find(isDays)?.index ?? pick('date', (c) => share(c, isSerial) > 0.9, 3))
  take('valueDate', pick('valueDate', isDays))
  const codes = all.filter((c) => free(c) && c.filled >= rows.length * 0.8 && share(c, (s) => s.length <= 4 && currencyOf(s) !== null) > 0.9)
  take('currency', codes.sort((x, y) => rank(y, 'currency') - rank(x, 'currency'))[0]?.index)
  const letters = all.filter((c) => {
    if (!free(c) || !isWords(c)) return false
    const says = sidesIn(textsOf(rows, c.index), c.heading)
    const kinds = new Set(rows.map((r) => says(asText(r[c.index]))))
    return share(c, (s) => says(s) !== 0) > 0.95 && (score(c, 'direction') >= 2 || (kinds.has(1) && kinds.has(-1)))
  }).sort((x, y) => rank(y, 'direction') - rank(x, 'direction'))[0]?.index

  const found = findAmounts()
  for (const role of ['amount', 'debit', 'credit', 'fee', 'balance'] as const) take(role, found[role])
  // Beside "Amount (EUR)" another currency is the one that was changed into euros.
  if (currencyIn(all[columns.amount ?? columns.credit ?? -1]?.heading ?? '')) delete columns.currency
  // Letters that only repeat the minus of the amounts say nothing new.
  if (columns.amount !== undefined ? !habitsOf(rows, { ...columns, direction: letters }, headings).signed : letters === (columns.balance ?? NaN) + 1) take('direction', letters)
  take('status', pick('status', (c) => isWords(c) && (share(c, (s) => outcome(s) !== null) >= 0.5 || share(c, (s) => /never|pending/.test(outcome(s) ?? '')) > 0), 2))
  take('reference', findReference())
  return { columns, text: findText() }

  function findAmounts(): Columns {
    const numeric = all.filter((c) => free(c) && isNumbers(c)).slice(0, 40)
    const named = pick('balance', isNumbers)
    const usable = numeric.filter((c) => c.index !== named)
    const unnamed = usable.filter((c) => !Object.values(scores[c.index]).some((s) => s >= 2))
    const fees = usable.filter((c) => score(c, 'fee') >= 2)
    const others = usable.filter((c) => (['amount', 'debit', 'credit', 'fee'] as const).every((role) => score(c, role) < 2))

    // A provider pays out what is left after its fees, while a customer pays what the invoice says with tax.
    const wanted = fees.length ? 'net' : numeric.some((c) => isTax(c.heading)) ? 'gross' : null
    const lean = (c: Column) => {
      const l = wanted && leaning(c.heading)
      return !l ? 0 : l === wanted ? 1 : -1
    }
    const amounts = usable.filter((c) => score(c, 'amount') >= Math.max(1, scores[c.index].fee ?? 0)).sort((x, y) => rank(y, 'amount') + lean(y) - rank(x, 'amount') - lean(x))

    // A column of money out may be empty in a month without any, but it stands beside money in.
    const side = (role: Label) => all.filter((c) => free(c) && c.index !== named && (c.filled === 0 || isNumbers(c)) && score(c, role) >= 2)
    const [outs, ins] = [side('debit'), side('credit')]
    const beside = (x: Column, y: Column) => (Math.abs(x.index - y.index) === 1 ? 1 : 0)
    const pairs = outs.flatMap((d) => ins.filter((c) => c !== d && c.filled + d.filled > 0).map((c) => [d, c] as const))
      .sort(([d, c], [e, f]) => rank(e, 'debit') + rank(f, 'credit') + beside(e, f) - rank(d, 'debit') - rank(c, 'credit') - beside(d, c))
    /** Whether each row uses one of the two columns and leaves the other. */
    const takeTurns = (x: Column, y: Column) => {
      let [first, second, both] = [0, 0, 0]
      for (const r of rows) {
        const [p, q] = [isAmount(r[x.index]), isAmount(r[y.index])]
        if (p && q) both++
        else if (p) first++
        else if (q) second++
      }
      return first > 0 && second > 0 && both <= (first + second) * 0.05
    }
    const near = (x: Column, y: Column) => x !== y && Math.abs(x.index - y.index) <= 3 && takeTurns(x, y)

    const uses = (x: Columns) => [x.amount, x.debit, x.credit]
    const covers = (x: Columns) => rows.filter((r) => uses(x).some((i) => i !== undefined && !isNothing(r[i]))).length
    const byName: Columns[] = [
      ...pairs.map(([d, c]) => ({ debit: d.index, credit: c.index })),
      ...amounts.map((c) => ({ amount: c.index })),
      ...outs.flatMap((d) => others.filter((c) => near(d, c)).map((c) => ({ debit: d.index, credit: c.index }))),
      ...ins.flatMap((c) => others.filter((d) => near(d, c)).map((d) => ({ debit: d.index, credit: c.index }))),
      ...[...outs, ...ins].filter((c) => c.filled).map((c) => ({ amount: c.index })),
    ].slice(0, 40)
    const most = Math.max(...byName.map(covers))
    // From the clearest to the vaguest way to read the amounts.
    const readings: Columns[] = [
      ...byName.filter((x) => covers(x) >= most * 0.8),
      ...unnamed.flatMap((x) => unnamed.filter((y) => y.index > x.index && near(x, y)).map((y) => ({ debit: x.index, credit: y.index }))).slice(0, 40),
      ...[...unnamed].sort((x, y) => Number(varies(y)) - Number(varies(x)) || y.negatives - x.negatives || y.fractions - x.fractions || x.index - y.index).map((c) => ({ amount: c.index })),
    ]
    if (!readings.length) return { balance: named }

    // A running balance can only be followed by the right amounts, so where there is one it has the last word.
    const steps = onlyEntries(sheet.rows.slice(header + 1, header + 401), sheet.rows[header])
    const apart = steps.map((r) => (columns.currency === undefined ? '' : asText(r[columns.currency])))
    const values = numbersIn(steps, numeric)
    const balances = named !== undefined ? [named] : unnamed.filter((c) => c.filled >= rows.length * 0.6).slice(0, 12).map((c) => c.index)
    // Any day that a cell may stand for is enough to see in which order the rows stand.
    const run = runOf(steps.flatMap((r) => dayIn(r[columns.date ?? -1], 'dmy') ?? dayIn(r[columns.date ?? -1], 'mdy') ?? []))
    let early: Columns | null = null
    for (const x of readings) {
      for (const balance of balances) {
        if (uses(x).includes(balance)) continue
        const options = [x, ...fees.filter((f) => !uses(x).includes(f.index)).map((f) => ({ ...x, fee: f.index }))]
        // The side of a balance stands in the same cell, as in "500.00 Dr", or in the next one.
        const beside = x.amount === undefined && letters === balance + 1 ? habitsOf(steps, { direction: letters }, headings).side : null
        const sides = steps.map((r) => beside?.(r) || (typeof r[balance] === 'string' ? sideOf(parseAmount(r[balance] as string, '.') ?? parseAmount(r[balance] as string, ',')) : 0))
        const signed = values(balance).map((v, i) => (v === null ? null : sides[i] ? Math.abs(v) * sides[i] : v))
        const tried = options.map((o) => ({ ...follow(signed, movesOf(steps, { ...o, direction: letters }, headings, values), apart), o }))
        const best = tried.reduce((p, q) => (q.share > p.share ? q : p))
        if (best.share < PROOF) continue
        // In a ledger of a bank account the debit side is the money that comes in. Its balance rises with debits, or stands on their side.
        const { debit, credit } = best.o
        // A balance that only fits when read against the order of the days is the one before each row, and moves the other way.
        const before = run === (best.upwards ? 1 : -1)
        const turned = best.sign === (before ? 1 : -1) || sides.filter((s) => s < 0).length * 2 > sides.filter(Boolean).length
        const columns = { ...best.o, balance, ...(turned && debit !== undefined && { debit: credit, credit: debit }) }
        if (!before) return columns
        early ??= columns
      }
    }
    return early ?? { ...readings[0], balance: named }
  }

  function findReference(): number | undefined {
    const digits = (c: Column) => share(c, (s) => /\d/.test(s))
    /** 1, 2, 3 in a first column counts the rows and names no document. */
    const counts = (c: Column) => {
      const n = rows.slice(0, 50).map((r) => Number(asText(r[c.index]) || NaN))
      return n.length > 1 && (n[0] <= 1 || n[n.length - 1] <= 1) && n.every((v, i) => !i || Math.abs(v - n[i - 1]) === 1)
    }
    const fits = (c: Column) => free(c) && c.filled > 0 && c.days < 0.6 && !counts(c)
    const named = all.filter((c) => fits(c) && score(c, 'reference') >= 1 && varies(c) && digits(c) >= 0.5)
    /** Numbers that a program gives its rows say less than a document number such as INV-42. */
    const value = (c: Column) => rank(c, 'reference') - (isInternal(c.heading) ? 0.3 : 0) + 0.2 * share(c, (s) => /\d/.test(s) && (/\p{L}/u.test(s) || s.length > 5))
    const unnamed = all.filter((c) => fits(c) && c.numbers < 1 && c.distinct > 0.9 && c.filled >= rows.length * 0.5 && !Object.values(scores[c.index]).some((s) => s >= 1) &&
      share(c, (s) => /\d/.test(s) && s.length > 4 && s.length <= 24 && !/\s\S+\s|^\d\d?:\d\d/.test(s)) > 0.9)
    return (named.sort((x, y) => value(y) - value(x))[0] ?? unnamed[0] ??
      all.find((c) => free(c) && !c.filled && score(c, 'reference') >= 3))?.index
  }

  function findText(): number[] {
    const long = (c: Column, least: number) => share(c, (s) => s.length > least)
    const speaks = (c: Column) => free(c) && c.filled > 0 && c.days < 0.6 && share(c, (s) => /^[A-Z]{2}\d{2}[A-Z\d ]{8,}$/.test(s)) < 0.5 &&
      ((isWords(c) && share(c, (s) => /\p{L}{2}/u.test(s)) > 0.3) || ((scores[c.index].text ?? 0) >= 3 && share(c, (s) => /\d/.test(s)) < 0.5))
    const best = (c: Column) => Math.max(1, ...Object.values(scores[c.index]))
    const speaking = all.filter(speaks)
    // References that are mostly words, such as "Rent", are descriptions too.
    const named = speaking.filter((c) => (scores[c.index].text ?? 0) >= best(c) || (score(c, 'reference') >= Math.max(2, best(c)) && share(c, (s) => /\d/.test(s)) < 0.5))
    const unnamed = speaking.filter((c) => best(c) < 2).sort((x, y) => long(y, 10) - long(x, 10))
    let text = named.some(varies) ? named.filter(varies) : named
    if (header < 0) text = unnamed.filter((c) => c.filled < 4 || c.common < 0.7).slice(0, 4)
    else if (!text.length && unnamed.length && long(unnamed[0], 10) > 0.2) text = unnamed.slice(0, 1)
    // A column without a heading goes on with what stands to its left.
    for (const c of speaking) if (header >= 0 && !c.heading && !text.includes(c) && text.some((t) => t.index === c.index - 1)) text = [...text, c]
    // Where some rows would be left without a word, their type says at least what they are.
    const dated = rows.filter((r) => columns.date === undefined || isDate(r[columns.date]))
    const silent = dated.filter((r) => !text.some((c) => asText(r[c.index]))).length
    const types = speaking.filter((c) => score(c, 'direction') >= 2 && long(c, 3) > 0.5).sort((x, y) => rank(y, 'direction') - rank(x, 'direction'))
    if (silent > dated.length * 0.05) text = [...text, ...types.slice(0, 1)]
    return (text.length ? text : unnamed.slice(0, 1)).map((c) => c.index).sort((x, y) => x - y)
  }
}

/** The numbers of each column as plain numbers, read once. They only serve to compare columns, never as amounts. */
function numbersIn(rows: Row[], columns: Column[]): (index: number | undefined) => (number | null)[] {
  let commas = 0
  for (const { index } of columns) {
    for (const r of rows) {
      const proof = typeof r[index] === 'string' ? decimalEvidence(r[index] as string) : 'none'
      commas += proof === 'comma' ? 1 : proof === 'dot' ? -1 : 0
    }
  }
  const mark: DecimalMark = commas > 0 ? ',' : '.'
  const known = new Map<number, (number | null)[]>()
  const read = (c: Cell | undefined): number | null => {
    if (typeof c === 'number') return c
    if (typeof c !== 'string') return null
    const proof = decimalEvidence(c)
    const a = parseAmount(c, proof === 'dot' ? '.' : proof === 'comma' ? ',' : mark)
    return a && Number(`${a.negative !== (a.mark === 'DR') ? '-' : ''}${a.digits}e-${a.decimals}`)
  }
  return (index) => {
    if (index === undefined) return rows.map(() => null)
    const list = known.get(index) ?? rows.map((r) => read(r[index]))
    known.set(index, list)
    return list
  }
}

/** What each row adds, if its columns are read in this way. */
function movesOf(rows: Row[], columns: Columns, headings: string[], values: (index: number | undefined) => (number | null)[]): number[] {
  const habits = habitsOf(rows, columns, headings)
  const [amount, debit, credit, fee] = [columns.amount, columns.debit, columns.credit, columns.fee].map(values)
  return rows.map((r, i) => {
    const letter = columns.amount === undefined || habits.signed ? 1 : habits.side(r) || 1
    return (amount[i] ?? 0) * letter + (credit[i] ?? 0) + (debit[i] ?? 0) * (habits.debitsMinus ? 1 : -1) + (fee[i] ?? 0) * (habits.feesMinus ? 1 : -1)
  })
}
