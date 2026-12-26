import { dayOf } from '../src/core/dates'
import type { Entry } from '../src/core/types'
import type { Link } from '../src/match/types'

/** Two files about the same events, written by different systems, with the true answer known. */
export interface World {
  a: Entry[]
  b: Entry[]
  truth: Link[]
}

export function random(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t = (t + 0x6d2b79f5) >>> 0
    let x = Math.imul(t ^ (t >>> 15), 1 | t)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

const NAMES = ['Northwind Traders', 'Acme Industrial Supply', 'Blue Harbor Coffee', 'Lindqvist & Partners', 'Müller Maschinenbau GmbH', 'Çelik Lojistik', 'Santos Importação', 'Nakamura Trading',
  'Greenfield Dairy', 'Orion Software', 'Falcon Couriers', 'Baker Street Books', 'Delta Office Goods', 'Polaris Energy', 'Kowalski Transport', 'Riviera Hotels', 'Summit Legal LLP', 'Cedar Print Works',
  'Atlas Cleaning', 'Vega Telecom', 'Harper Dental', 'Novak Steel', 'Silva Vineyards', 'Osprey Security', 'Maple Insurance', 'Tundra Freight', 'Iris Pharmacy', 'Cobalt Studios', 'Juniper Foods', 'Zenith Motors']
const FIRST = dayOf(2026, 11, 1)!

export interface Shape {
  rows: number
  /** Share of payments whose bank text names the document. */
  named: number
  /** Share of payments that cover several documents. */
  batches: number
  /** Share of amounts without cents, which are easier to confuse. */
  round: number
  /** Share of rows that exist in one file only. */
  alone: number
  /** Share of bank texts that say nothing about the payer. */
  vague: number
  /** Share of payments with a slip: swapped digits, a wrong sign, a deducted fee, a late date. */
  slips: number
  /** Share of rows that belong to a payment that comes back every week with the same amount. */
  weekly: number
  days: number
}

const PLAIN: Shape = { rows: 300, named: 0.5, batches: 0.06, round: 0.3, alone: 0.07, vague: 0.05, slips: 0.02, weekly: 0.05, days: 30 }

export const SHAPES: Record<string, Shape> = {
  'invoices with numbers': { ...PLAIN, named: 0.9, batches: 0.1 },
  'names only': { ...PLAIN, named: 0 },
  'poor texts and round amounts': { ...PLAIN, named: 0.2, round: 0.7, vague: 0.5 },
  'half of the rows have no partner': { ...PLAIN, alone: 0.5 },
  'many weekly payments': { ...PLAIN, named: 0.2, weekly: 0.4 },
  'careless bookkeeping': { ...PLAIN, slips: 0.2 },
  'a small month': { ...PLAIN, rows: 40 },
  'a busy quarter': { ...PLAIN, rows: 4000, days: 90 },
}

export function world(seed: number, shape: Shape): World {
  const next = random(seed)
  const int = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1))
  const pick = <T>(list: readonly T[]) => list[int(0, list.length - 1)]
  const chance = (p: number) => next() < p
  const a: Entry[] = []
  const b: Entry[] = []
  const truth: Link[] = []
  const put = (list: Entry[], day: number, amount: number, reference: string, text: string) =>
    list.push({ row: list.length + 2, day, amount, currency: 'EUR', reference, text }) - 1

  const price = () => {
    const size = 10 ** (1.2 + next() * 2.6)
    if (chance(shape.round)) return Math.max(100, Math.round(size / 5) * 500)
    return chance(0.1) ? Math.max(1, Math.round(size)) * 100 - 1 : Math.max(101, Math.round(size * 100))
  }
  let number = 10400
  /** What a bank makes of a name: capitals, cut off, with words of its own around it. */
  const bankText = (name: string, documents: string[]) => {
    const flat = name.normalize('NFKD').replace(/\p{M}/gu, '').toUpperCase()
    const cut = chance(0.3) ? flat.slice(0, int(6, 14)) : flat
    const named = documents.length && chance(shape.named)
    const style = pick(['INV-', 'INV ', 'Invoice ', '', 'INVOICE NO. '])
    const list = named ? ` ${documents.map((d) => style + d).join(pick([', ', ' ', '/']))}` : ''
    return pick([`SEPA CREDIT ${cut}${list}`, `${cut}${list}`, `TRANSFER ${cut}${list} REF ${int(100000, 999999)}`, chance(0.3) ? `PAYMENT${list}` : `${cut}${list}`])
  }
  const lag = () => pick([0, 0, 0, 1, 1, 1, 2, 2, 3, 4])

  const say = (name: string, documents: string[]) =>
    chance(shape.vague) ? pick(['PAYMENT', 'TRANSFER', `POS ${int(1000, 9999)}`, 'ONLINE BANKING']) : bankText(name, documents)

  while (a.length < shape.rows) {
    const name = pick(NAMES)
    const day = FIRST + int(0, shape.days - 6)
    const sign = chance(0.6) ? 1 : -1
    let kind = next()
    const is = (share: number) => (kind -= share) < 0
    if (is(shape.batches)) {
      // One payment for two to five documents.
      const rows: number[] = []
      const documents: string[] = []
      let sum = 0
      const wide = chance(0.5) ? 3 : 25
      for (let k = int(2, 5); k > 0; k--) {
        const amount = price() * sign
        documents.push(String(++number))
        rows.push(put(a, day - int(0, wide), amount, `INV-${number}`, name))
        sum += amount
      }
      truth.push({ a: rows, b: [put(b, day + int(0, 2), sum, '', say(name, documents))] })
    } else if (is(shape.weekly)) {
      const amount = price() * sign
      for (let d = FIRST + int(0, 6); d < FIRST + shape.days - 5; d += 7) {
        const i = put(a, d, amount, `INV-${++number}`, name)
        // Now and then a week is missing on one side.
        if (!chance(0.1)) truth.push({ a: [i], b: [put(b, d + pick([0, 1, 1, 2]), amount, '', say(name, [String(number)]))] })
      }
    } else if (is(shape.slips)) {
      const amount = price() * sign
      const i = put(a, day, amount, `INV-${++number}`, name)
      const digits = String(Math.abs(amount))
      const k = int(0, digits.length - 2)
      const swapped = sign * Number(digits.slice(0, k) + digits[k + 1] + digits[k] + digits.slice(k + 2))
      const [paid, late] = pick([[swapped, 0], [-amount, 0], [amount - 150, 0], [Math.round(amount * 0.98), 0], [amount, int(10, 40)]])
      truth.push({ a: [i], b: [put(b, day + late + int(0, 2), paid, '', say(name, [String(number)]))] })
    } else if (is(shape.alone)) {
      if (chance(0.5)) put(a, day, price() * sign, `INV-${++number}`, name)
      else put(b, day, price() * sign, '', say(name, []))
    } else if (is(0.02)) put(b, day, -pick([250, 500, 1200]), '', pick(['ACCOUNT FEE', 'TRANSFER FEE']))
    else {
      const amount = price() * sign
      const i = put(a, day, amount, `INV-${++number}`, name)
      truth.push({ a: [i], b: [put(b, day + lag(), amount, '', say(name, [String(number)]))] })
    }
  }
  return { a, b, truth }
}

export interface Score {
  groups: number
  matched: number
  wrong: number
  proposed: number
  wrongProposals: number
  missed: number
  examples: Link[]
}

/** Compares a result with the truth. Rows that nobody could tell apart may be swapped. */
export function score(w: World, groups: readonly (Link & { status: string })[]): Score {
  const name = (list: Entry[], rows: number[]) => rows.map((i) => `${list[i].day}/${list[i].amount}/${list[i].reference}/${list[i].text}`).sort().join('+')
  const left = new Map<string, number>()
  for (const t of w.truth) {
    const k = `${name(w.a, t.a)}=${name(w.b, t.b)}`
    left.set(k, (left.get(k) ?? 0) + 1)
  }
  const out: Score = { groups: w.truth.length, matched: 0, wrong: 0, proposed: 0, wrongProposals: 0, missed: 0, examples: [] }
  for (const g of groups) {
    const k = `${name(w.a, g.a)}=${name(w.b, g.b)}`
    const n = left.get(k) ?? 0
    if (n) left.set(k, n - 1)
    if (g.status === 'matched') {
      if (n) out.matched++
      else {
        out.wrong++
        out.examples.push(g)
      }
    } else if (n) out.proposed++
    else out.wrongProposals++
  }
  out.missed = out.groups - out.matched - out.proposed
  return out
}
