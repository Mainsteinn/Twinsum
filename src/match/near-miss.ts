import { assign, clusters, type Edge } from './assign'
import { byDay, near, type Odds } from './odds'
import { push, type Side, type State } from './state'
import type { Rule, Strength } from './types'

/** Passes that explain what almost fits. Everything found here waits for a person. */

/** Days in which a payment with the right amount may still turn up late. */
const LATE = 60

/** An entry and its reversal inside one file: they cancel out and need no partner. */
export function offsets(s: State, odds: Odds): void {
  for (const which of ['a', 'b'] as const) {
    const side = s[which]
    const day = (i: number) => side.entries[i].day
    const minus = new Map<string, number[]>()
    for (const i of side.open()) if (side.entries[i].amount < 0) push(minus, `${side.entries[i].currency}|${-side.entries[i].amount}`, i)
    for (const list of minus.values()) list.sort(byDay(day))
    for (const i of side.open()) {
      const x = side.entries[i]
      if (x.amount <= 0) continue
      const list = (minus.get(`${x.currency}|${x.amount}`) ?? []).filter((k) => side.free[k])
      const close = near(list, day, x.day, LATE)
      const named = close.find((k) => side.codes[i].some((c) => side.codes[k].includes(c) && side.byCode.get(c)!.length <= 4))
      const partner = named ?? close.find((k) => alike(side, i, k))
      if (partner === undefined || (named === undefined && odds.around(which, x.day, LATE) * odds.chance(x.amount) > 0.05)) continue
      const rows = [i, partner].sort((p, q) => p - q)
      s.take(which === 'a' ? { a: rows, b: [] } : { a: [], b: rows }, 'review', 'offset', named === undefined ? 'fair' : 'strong')
    }
  }
}

/** The same description, apart from words such as "reversal". */
function alike(side: Side, i: number, k: number): boolean {
  const [x, y] = [side.words[i], side.words[k]]
  return Math.min(x.length, y.length) >= 2 && (x.every((w) => y.includes(w)) || y.every((w) => x.includes(w)))
}

interface Hint extends Edge {
  rule: Rule
  strength: Strength
}

/** Both files name the same document, but the amounts differ. */
export function referenceMismatches(s: State): void {
  const { a, b } = s
  for (const [from, hub, rim] of [['a', a, b], ['b', b, a]] as const) {
    for (const i of hub.open()) {
      const rows = new Set<number>()
      for (const c of hub.codes[i]) {
        const list = rim.byCode.get(c)
        if (list && list.length <= 3 && hub.byCode.get(c)!.length === 1) for (const j of list) if (rim.free[j] && rim.entries[j].currency === hub.entries[i].currency) rows.add(j)
      }
      if (rows.size < 2) continue
      const others = [...rows]
      const total = hub.entries[i].amount
      const off = Math.abs(total - s.sum(rim, others))
      if (off <= Math.abs(total) * 0.2) s.take(from === 'a' ? { a: [i], b: others } : { a: others, b: [i] }, 'review', 'difference', off <= Math.abs(total) * 0.05 ? 'strong' : 'fair')
    }
  }
  const hints: Hint[] = []
  const seen = new Set<number>()
  for (const [code, inA] of a.byCode) {
    const inB = b.byCode.get(code)
    if (!inB || inA.length > 3 || inB.length > 3) continue
    for (const i of inA) {
      for (const j of inB) {
        const key = i * b.size + j
        if (!a.free[i] || !b.free[j] || seen.has(key) || a.entries[i].currency !== b.entries[j].currency) continue
        seen.add(key)
        hints.push({ a: i, b: j, ...compare(a.entries[i].amount, b.entries[j].amount) })
      }
    }
  }
  takeBest(s, hints)
}

/** What kind of slip leads from one amount to the other. */
function compare(x: number, y: number): { rule: Rule; strength: Strength; score: number } {
  if (x === y) return { rule: 'late', strength: 'strong', score: 5 }
  if (x === -y) return { rule: 'sign', strength: 'strong', score: 4 }
  if (Math.sign(x) === Math.sign(y)) {
    if (slips(x).includes(y)) return { rule: 'digits', strength: 'strong', score: 4 }
    if (shifts(x).includes(y)) return { rule: 'shifted', strength: 'strong', score: 4 }
  }
  const off = Math.abs(x - y) / Math.max(Math.abs(x), Math.abs(y))
  return { rule: 'difference', strength: off <= 0.05 ? 'strong' : off <= 0.5 ? 'fair' : 'weak', score: 3 - off }
}

/** The amounts that come from swapping two neighbouring digits. */
function slips(amount: number): number[] {
  const s = String(Math.abs(amount))
  const out: number[] = []
  for (let k = 0; k < s.length - 1; k++) {
    if (s[k] === s[k + 1]) continue
    const t = s.slice(0, k) + s[k + 1] + s[k] + s.slice(k + 2)
    if (t[0] !== '0') out.push(Math.sign(amount) * Number(t))
  }
  return out
}

/** The amounts that come from a decimal mark in the wrong place. */
const shifts = (x: number): number[] => [x * 10, x * 100, x * 1000, x / 10, x / 100, x / 1000].filter((v) => Number.isInteger(v))

/** The amounts that come from one mistyped digit. Tiny changes are left to the search for small differences. */
function typos(amount: number): number[] {
  const s = String(Math.abs(amount))
  const out: number[] = []
  for (let k = 0; k < s.length; k++) {
    for (let d = k ? 0 : 1; d < 10; d++) if (String(d) !== s[k]) out.push(Math.sign(amount) * Number(s.slice(0, k) + d + s.slice(k + 1)))
  }
  return out.filter((v) => Math.abs(v - amount) * 100 > Math.abs(amount))
}

/** No shared document, but the amounts are related in a way that people and exports often cause. */
export function amountMismatches(s: State, odds: Odds): void {
  const { a, b } = s
  const reach = s.settings.days
  const dayB = (j: number) => b.entries[j].day
  const buckets = new Map<string, number[]>()
  for (const j of b.open()) push(buckets, `${b.entries[j].currency}|${b.entries[j].amount}`, j)
  for (const list of buckets.values()) list.sort(byDay(dayB))
  const hints: Hint[] = []
  for (const i of a.open()) {
    const x = a.entries[i]
    const kinds: [Rule, number[], number, number][] = [
      ['late', [x.amount], LATE, 0.15],
      ['sign', [-x.amount], reach, 0.05],
      ['digits', slips(x.amount), reach, 0.03],
      ['shifted', shifts(x.amount), reach, 0.02],
      ['digits', typos(x.amount), reach, 0.01],
    ]
    for (const [rule, amounts, days, usual] of kinds) {
      for (const amount of amounts) {
        const list = buckets.get(`${x.currency}|${amount}`)
        if (!list) continue
        for (const j of near(list, dayB, x.day, days, 8)) {
          if (s.conflict(i, j)) continue
          const lag = rule === 'late' ? 1 : odds.lag(s.apart(i, j))
          // Every amount that was tried is one more chance for an accident.
          const noise = odds.around('b', x.day, days) * odds.chance(amount) * amounts.length
          const weight = usual * lag * s.likeness(i, j)
          const sure = weight / (weight + noise)
          if (sure > 0.5) hints.push({ a: i, b: j, rule, score: sure, strength: sure > 0.97 ? 'strong' : sure > 0.8 ? 'fair' : 'weak' })
        }
      }
    }
  }
  takeBest(s, hints)
  smallDifferences(s, odds)
}

/** The same payer around the same day with a slightly different amount, such as a deducted fee. */
function smallDifferences(s: State, odds: Odds): void {
  const { a, b } = s
  const rows = b.open().sort((x, y) => b.entries[x].amount - b.entries[y].amount)
  const hints: Hint[] = []
  for (const i of a.open()) {
    const x = a.entries[i]
    const room = Math.max(Math.abs(x.amount) * 0.05, 5 * 10 ** s.scale)
    let lo = 0
    let hi = rows.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (b.entries[rows[mid]].amount < x.amount - room) lo = mid + 1
      else hi = mid
    }
    for (let k = lo, tried = 0; k < rows.length && b.entries[rows[k]].amount <= x.amount + room && tried < 400; k++, tried++) {
      const j = rows[k]
      const y = b.entries[j]
      const apart = s.apart(i, j)
      if (y.currency !== x.currency || Math.sign(y.amount) !== Math.sign(x.amount) || apart === null || Math.abs(apart) > s.settings.days || s.conflict(i, j)) continue
      const weight = 0.05 * odds.lag(apart) * s.likeness(i, j)
      const noise = odds.around('b', x.day, s.settings.days) * Math.min(1, (Math.abs(x.amount - y.amount) * 2 + 1) / (Math.abs(x.amount) * 9.2))
      const sure = weight / (weight + noise)
      if (sure > 0.6) hints.push({ a: i, b: j, rule: 'difference', score: sure, strength: sure > 0.95 ? 'fair' : 'weak' })
    }
  }
  takeBest(s, hints)
}

function takeBest(s: State, hints: Hint[]): void {
  for (const cluster of clusters(hints, s.a.size, s.b.size)) {
    for (const h of assign(cluster) as Hint[]) {
      if (s.a.free[h.a] && s.b.free[h.b]) s.take({ a: [h.a], b: [h.b] }, 'review', h.rule, h.strength)
    }
  }
}
