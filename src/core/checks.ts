import type { Prepared } from './prepare'
import { count, showAmount, showDay } from './show'
import { fold } from './text'
import type { DecimalMark, Entry, Finding, Level } from './types'

export interface Evidence {
  /** The running balance written on each entry's row. */
  balances: (number | null)[]
  /** Totals written in the file, and how many entries came before each. */
  totals: { row: number; amount: number; after: number }[]
  badAmounts: [number, string][]
  badDates: [number, string][]
  noDates: number[]
  /** Rows that took the date of the row above. */
  carried: number[]
  /** Rows without a sign of their own whose balance shows that money went out, and the row that has no balance before it. */
  signs: { out: number[]; unsure: number | null } | null
  /** Rows whose status says that the money has yet to move, or never did. */
  pending: number[]
  voids: [number, string][]
  styles: Record<DecimalMark, number[]>
  longDecimals: number[]
  lostDigits: number[]
  notes: string[]
  today: number
  hasDates: boolean
}

export function checkEntries(p: Prepared, e: Evidence): Finding[] {
  const found: Finding[] = []
  const add = (id: string, level: Level, title: string, detail: string, rows: number[] = []) => found.push({ id, level, title, detail, rows })
  const money = (v: number) => showAmount(v, p.scale)
  const { entries } = p

  if (e.badAmounts.length) {
    const [row, text] = e.badAmounts[0]
    add('amount-unreadable', 'error', `${count(e.badAmounts.length, 'amount')} could not be read`,
      `Row ${row} holds "${text.slice(0, 40)}". These rows are left out until the file is corrected.`, e.badAmounts.map(([r]) => r))
  }
  if (e.badDates.length) {
    const [row, text] = e.badDates[0]
    add('date-unreadable', 'warning', `${count(e.badDates.length, 'date')} could not be read`,
      `Row ${row} holds "${text.slice(0, 40)}". These rows stay in, but they can only match by reference.`, e.badDates.map(([r]) => r))
  }
  if (e.noDates.length) {
    add('date-missing', 'warning', `${count(e.noDates.length, 'row')} without a date`, 'They stay in, but they can only match by reference.', e.noDates)
  }
  if (e.carried.length) {
    add('date-carried', 'note', `${count(e.carried.length, 'row')} took the date above`, 'The date stands only beside the first row of each day, as in a printed ledger or a sheet with merged cells.', e.carried)
  }
  if (e.signs) {
    const { out, unsure } = e.signs
    add('signs-shown', 'note', 'The balance shows which amounts went out',
      `The amounts carry no sign. ${count(out.length, 'row lowers', 'rows lower')} the balance and ${out.length === 1 ? 'counts' : 'count'} as money out.${unsure === null ? '' : ` Row ${unsure} has no balance before it and counts as money in.`}`, out)
  }
  if (e.styles['.'].length && e.styles[','].length) {
    const fewer = e.styles['.'].length < e.styles[','].length ? '.' : ','
    add('styles-mixed', 'warning', 'Amounts are written in two styles',
      `Most use a ${fewer === '.' ? 'comma' : 'point'} before the cents, but ${count(e.styles[fewer].length, 'amount uses', 'amounts use')} a ${fewer === '.' ? 'point' : 'comma'}. Each was read in its own style.`,
      e.styles[fewer])
  }
  if (e.lostDigits.length) {
    add('digits-lost', 'error', `${count(e.lostDigits.length, 'long number')} lost digits`,
      'A spreadsheet shortened these references to a form like 1.23457E+17. Export the file again and keep that column as text.', e.lostDigits)
  }

  checkBalances(p, e, add, money)
  for (const t of e.totals) {
    const above = entries.slice(0, t.after)
    const sum = above.reduce((s, x) => s + x.amount, 0)
    const ins = above.reduce((s, x) => s + Math.max(x.amount, 0), 0)
    const since = e.totals.filter((o) => o.row < t.row).pop()?.after ?? 0
    const part = entries.slice(since, t.after).reduce((s, x) => s + x.amount, 0)
    // Some ledgers count the opening balance as well, and some statements add up what went in and what went out.
    if (!t.amount || [sum, part, sum + (p.opening ?? 0), ins, ins - sum].some((s) => Math.abs(s) === Math.abs(t.amount))) continue
    add('total-differs', 'warning', `The total in row ${t.row} does not match its rows`,
      `It says ${money(t.amount)}, but the rows above it add up to ${money(sum)}. Rows may be missing from the file.`, [t.row])
  }

  checkRepeats(entries, add, money)
  checkDays(entries, e, add)
  checkSeries(entries, add)
  checkSizes(entries, add, money)

  if (p.currencies.length > 1) {
    const list = p.currencies.map((c) => `${c || 'no currency'} (${entries.filter((x) => x.currency === c).length})`).join(', ')
    add('currencies', 'note', `${p.currencies.length} currencies`, `${list}. Each currency is compared on its own.`)
  }
  if (e.longDecimals.length) {
    add('decimals-long', 'note', `${count(e.longDecimals.length, 'amount')} with more than ${p.scale} decimals`,
      `They come from a calculation and were rounded to ${p.scale} decimals.`, e.longDecimals)
  }
  if (e.voids.length) {
    const [row, word] = e.voids[0]
    add('never-happened', 'note', `${count(e.voids.length, 'row')} left out because no money moved`, `Row ${row} is marked "${word.slice(0, 40)}".`, e.voids.map(([r]) => r))
  }
  if (e.pending.length) {
    add('pending', 'note', `${count(e.pending.length, 'row is', 'rows are')} still pending`,
      e.pending.length === 1 ? 'It takes part in the comparison, but its date or amount may still change.' : 'They take part in the comparison, but their dates or amounts may still change.', e.pending)
  }
  const { total, balance, zero } = p.skipped
  const left = [
    total.length ? count(total.length, 'total row') : '',
    balance.length ? count(balance.length, 'balance row') : '',
    zero.length ? count(zero.length, 'row') + ' with an amount of zero' : '',
  ].filter(Boolean)
  if (left.length) add('left-out', 'note', `${left.join(', ')} left out`, total.length + balance.length + zero.length === 1 ? 'It is not a transaction, so it takes no part in the comparison.' : 'They are not transactions, so they take no part in the comparison.', [...total, ...balance, ...zero].sort((a, b) => a - b))
  for (const n of e.notes.filter((n) => /hidden|pending/.test(n))) add('file-note', 'note', n, '')
  const order: Level[] = ['error', 'warning', 'good', 'note']
  return found.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level))
}

type Add = (id: string, level: Level, title: string, detail: string, rows?: number[]) => void
type Money = (v: number) => string

/** Follows the running balance from row to row. A break means that rows are missing, changed or out of order. */
function checkBalances(p: Prepared, e: Evidence, add: Add, money: Money): void {
  const { entries } = p
  const known = e.balances.filter((b) => b !== null).length
  if (known >= 3 && known >= entries.length * 0.6) {
    // Statements run either way, some ledgers grow with debits, and some files keep a balance for each currency. All readings are tried.
    let best: [at: number, expected: number][] | null = null
    for (const apart of p.currencies.length > 1 ? [false, true] : [false]) {
      for (const upwards of [false, true]) {
        for (const sign of [1, -1]) {
          const breaks: [number, number][] = []
          const due = new Map<string, number>()
          for (let k = 0; k < entries.length; k++) {
            const i = upwards ? entries.length - 1 - k : k
            const key = apart ? entries[i].currency : ''
            const before = due.get(key)
            const expected = before === undefined ? null : before + entries[i].amount * sign
            const balance = e.balances[i]
            if (balance !== null && expected !== null && balance !== expected) breaks.push([i, expected])
            if (balance !== null || expected !== null) due.set(key, balance ?? expected!)
          }
          if (!best || breaks.length < best.length) best = breaks
        }
      }
    }
    if (!best!.length) add('balance-good', 'good', 'The running balance adds up', `All ${count(known, 'balance')} follow from the row before, so no row is missing in between.`)
    else if (best!.length <= Math.max(3, known * 0.1)) {
      const [i, expected] = best!.reduce((x, y) => (y[0] < x[0] ? y : x))
      add('balance-break', 'error', `The running balance breaks at row ${entries[i].row}`,
        `It should be ${money(expected)} there but says ${money(e.balances[i]!)}, a gap of ${money(e.balances[i]! - expected)}. A row is missing, changed or out of order.`,
        best!.map(([b]) => entries[b].row).sort((x, y) => x - y))
    }
  }
  if (p.opening !== null && p.closing !== null && entries.length) {
    const sum = entries.reduce((s, x) => s + x.amount, 0)
    const gap = p.closing - p.opening - sum
    if (!gap || p.opening - p.closing === sum) {
      add('closing-good', 'good', 'Opening balance plus all rows gives the closing balance', `${money(p.opening)} to ${money(p.closing)}. The file is complete.`)
    } else {
      add('closing-differs', 'error', 'The rows do not lead from the opening to the closing balance',
        `${money(p.opening)} plus all rows gives ${money(p.opening + sum)}, but the file closes at ${money(p.closing)}. ${money(Math.abs(gap))} is missing or extra.`)
    }
  }
}

function checkRepeats(entries: Entry[], add: Add, money: Money): void {
  const same = new Map<string, Entry[]>()
  const paid = new Map<string, Entry[]>()
  const push = (m: Map<string, Entry[]>, key: string, e: Entry) => {
    const list = m.get(key)
    if (list) list.push(e)
    else m.set(key, [e])
  }
  for (const e of entries) {
    const what = `${e.currency}|${e.amount}|${fold(e.reference)}`
    if (e.reference || e.text) push(same, `${e.day}|${what}|${fold(e.text)}`, e)
    if (e.reference && /\d{3}/.test(e.reference)) push(paid, what, e)
  }
  const twins = [...same.values()].filter((l) => l.length > 1)
  if (twins.length) {
    const extra = twins.reduce((n, l) => n + l.length - 1, 0)
    const [first] = twins
    add('repeated', 'warning', `${count(extra, 'row is', 'rows are')} repeated`,
      `Rows ${first.map((e) => e.row).join(' and ')} have the same date, amount and text (${money(first[0].amount)}). Check that they are not entered twice.`,
      twins.flatMap((l) => l.map((e) => e.row)))
  }
  const seen = new Set(twins.flat())
  // A reference that keeps coming back is a customer or contract number, not a document.
  const double = [...paid.values()].filter((l) => l.length === 2 && !l.every((e) => seen.has(e)))
  const uses = new Map<string, number>()
  for (const e of entries) if (e.reference) uses.set(fold(e.reference), (uses.get(fold(e.reference)) ?? 0) + 1)
  const real = double.filter((l) => uses.get(fold(l[0].reference)) === 2)
  if (real.length) {
    const [a, b] = real[0]
    add('double', 'warning', `${count(real.length, 'reference')} used twice for the same amount`,
      `${a.reference} appears in rows ${a.row} and ${b.row} for ${money(a.amount)} on different days. This is how double payments look.`,
      real.flatMap((l) => l.map((e) => e.row)))
  }
}

function checkDays(entries: Entry[], e: Evidence, add: Add): void {
  const dated = entries.filter((x): x is Entry & { day: number } => x.day !== null)
  if (dated.length < 5) return
  const days = dated.map((x) => x.day).sort((a, b) => a - b)
  const low = days[Math.floor(days.length * 0.05)]
  const high = days[Math.floor(days.length * 0.95)]
  const reach = Math.max(60, (high - low) * 0.75)
  const far = dated.filter((x) => x.day < low - reach || x.day > high + reach)
  if (far.length && far.length <= Math.max(2, dated.length * 0.03)) {
    add('date-far', 'warning', `${count(far.length, 'date is', 'dates are')} far from the others`,
      `Row ${far[0].row} says ${showDay(far[0].day)}, while most rows fall between ${showDay(low)} and ${showDay(high)}. Check the year.`, far.map((x) => x.row))
  }
  const ahead = dated.filter((x) => x.day > e.today + 1 && !far.includes(x))
  if (ahead.length) {
    add('date-ahead', 'note', `${count(ahead.length, 'row')} dated in the future`, `Row ${ahead[0].row} says ${showDay(ahead[0].day)}.`, ahead.map((x) => x.row))
  }
}

/** Document numbers that run on, such as INV-1001, INV-1002, should have no holes. */
function checkSeries(entries: Entry[], add: Add): void {
  const series = new Map<string, Map<number, string>>()
  for (const { reference } of entries) {
    const m = /^(.*?)(\d{2,9})$/.exec(reference.trim())
    if (!m) continue
    const key = `${m[1]}#${m[2].length}`
    const numbers = series.get(key) ?? new Map<number, string>()
    numbers.set(Number(m[2]), reference.trim())
    series.set(key, numbers)
  }
  for (const [key, numbers] of series) {
    const sorted = [...numbers.keys()].sort((a, b) => a - b)
    const span = sorted[sorted.length - 1] - sorted[0] + 1
    const missing = span - sorted.length
    // Only a series that is nearly complete was meant to be complete.
    if (sorted.length < 10 || !missing || missing > sorted.length * 0.1) continue
    const [prefix, width] = [key.slice(0, key.lastIndexOf('#')), Number(key.slice(key.lastIndexOf('#') + 1))]
    const holes: string[] = []
    for (let n = sorted[0]; n < sorted[sorted.length - 1] && holes.length < 6; n++) if (!numbers.has(n)) holes.push(prefix + String(n).padStart(width, '0'))
    add('series', 'warning', `${count(missing, 'number is', 'numbers are')} missing from a series`,
      `${holes.slice(0, 5).join(', ')}${missing > 5 ? ' and more' : ''} ${missing === 1 ? 'does' : 'do'} not appear between ${numbers.get(sorted[0])} and ${numbers.get(sorted[sorted.length - 1])}.`)
  }
}

/** Amounts far outside the usual range, measured on a log scale around the median so one giant cannot hide another. */
function checkSizes(entries: Entry[], add: Add, money: Money): void {
  const logs = entries.map((e) => Math.log10(Math.abs(e.amount) || 1))
  if (logs.length < 30) return
  const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)]
  const middle = median(logs)
  const spread = Math.max(median(logs.map((l) => Math.abs(l - middle))) * 1.4826, 0.1)
  const giants = entries.filter((_, i) => (logs[i] - middle) / spread > 4)
  if (!giants.length || giants.length > Math.max(1, entries.length * 0.02)) return
  giants.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
  add('size', 'note', `${count(giants.length, 'amount is', 'amounts are')} far larger than the rest`,
    `Row ${giants[0].row} holds ${money(giants[0].amount)}, while a typical row is about ${money(Math.round(10 ** middle))}.`, giants.map((e) => e.row))
}
