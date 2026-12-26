import type { State } from './state'

/**
 * How likely a match is, following the usual reasoning of record linkage:
 * evidence for "the same payment" is weighed against the number of rows that would fit by accident.
 */
export class Odds {
  /** Share of amounts that end in at least 0, 1, 2 … zeros. */
  private readonly round: number[]
  private readonly seenA: Map<number, number>
  private readonly seenB: Map<number, number>
  private readonly lags = new Map<number, number>()
  private lagTotal = 0
  private readonly daysA: Int32Array
  private readonly daysB: Int32Array

  constructor(private readonly s: State) {
    const count = (list: readonly { amount: number }[]) => {
      const m = new Map<number, number>()
      for (const e of list) m.set(e.amount, (m.get(e.amount) ?? 0) + 1)
      return m
    }
    this.seenA = count(s.a.entries)
    this.seenB = count(s.b.entries)
    const zeros = new Array<number>(16).fill(1)
    let n = 16
    for (const side of [s.a, s.b]) {
      for (const e of side.entries) {
        n++
        for (let z = 0; z <= trailingZeros(e.amount); z++) zeros[z]++
      }
    }
    this.round = zeros.map((z) => z / n)
    const sorted = (list: readonly { day: number | null }[]) => Int32Array.from(list.flatMap((e) => (e.day === null ? [] : [e.day]))).sort()
    this.daysA = sorted(s.a.entries)
    this.daysB = sorted(s.b.entries)
  }

  /** Remembers how far apart the dates of a certain match were, since most banks lag by the same few days. */
  learn(lag: number | null): void {
    if (lag === null || Math.abs(lag) > this.s.settings.days) return
    this.lags.set(lag, (this.lags.get(lag) ?? 0) + 1)
    this.lagTotal++
  }

  /** The chance that a random row carries exactly this amount. */
  chance(amount: number): number {
    const z = Math.min(15, trailingZeros(amount))
    const seen = Math.max(((this.seenA.get(amount) ?? 1) - 1) / this.s.a.size, ((this.seenB.get(amount) ?? 1) - 1) / this.s.b.size)
    return Math.max(seen, (this.round[z] * 10 ** z) / (Math.max(1, Math.abs(amount)) * 9.2))
  }

  /** Rows of the other file dated within `reach` days. */
  around(which: 'a' | 'b', day: number | null, reach: number): number {
    const days = which === 'a' ? this.daysA : this.daysB
    if (day === null || !days.length) return this.s[which].size
    return below(days, day + reach + 1) - below(days, day - reach) + this.s[which].size - days.length
  }

  /** How much more likely this distance in days is for one payment than for two unrelated ones. */
  lag(days: number | null): number {
    if (days === null) return 1
    const d = Math.abs(days)
    const reach = this.s.settings.days
    // Before anything is learnt, the same day is most likely and each further day less so.
    const usual = d === 0 ? 0.4 : 0.6 * 0.5 * 0.35 * 0.65 ** (d - 1)
    const p = ((this.lags.get(days) ?? 0) + 8 * usual) / (this.lagTotal + 8)
    return p * (2 * reach + 1)
  }
}

/** About one row in five has no partner, so this many random fits weigh as much as one true match. */
export const ALONE = 0.25

export function trailingZeros(n: number): number {
  let v = Math.abs(n)
  let z = 0
  while (v && v % 10 === 0) {
    v /= 10
    z++
  }
  return z
}

/** Number of values smaller than x in a sorted list. */
function below(sorted: Int32Array, x: number): number {
  let lo = 0
  let hi = sorted.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (sorted[mid] < x) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** Rows whose day lies within `reach` of `day`, nearest first and at most `most`. The list must be sorted by day, blanks last. */
export function near(list: number[], dayOf: (i: number) => number | null, day: number | null, reach: number, most = 40): number[] {
  if (day === null) return list.slice(0, most)
  let lo = 0
  let hi = list.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    const d = dayOf(list[mid])
    if (d !== null && d < day) lo = mid + 1
    else hi = mid
  }
  const out: number[] = []
  let left = lo - 1
  let right = lo
  const gap = (k: number) => {
    const d = k >= 0 && k < list.length ? dayOf(list[k]) : null
    return d === null ? Infinity : Math.abs(d - day)
  }
  while (out.length < most) {
    const l = gap(left)
    const r = gap(right)
    if (Math.min(l, r) === Infinity || Math.min(l, r) > reach) break
    out.push(list[l <= r ? left-- : right++])
  }
  for (let k = list.length - 1; k >= 0 && out.length < most && dayOf(list[k]) === null; k--) out.push(list[k])
  return out
}

export const byDay = (dayOf: (i: number) => number | null) => (x: number, y: number) => (dayOf(x) ?? 1e9) - (dayOf(y) ?? 1e9) || x - y
