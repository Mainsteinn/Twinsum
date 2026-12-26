import type { Entry } from '../core/types'
import type { Result } from './types'

/** The bridge from one total to the other. The lines always add up, whatever was matched. */
export interface Totals {
  currency: string
  a: number
  b: number
  countA: number
  countB: number
  onlyA: number
  onlyB: number
  countOnlyA: number
  countOnlyB: number
  /** Differences inside matched groups. */
  matched: number
  /** Differences inside groups that still wait for a person. */
  review: number
  matchedA: number
  matchedB: number
  reviewA: number
  reviewB: number
  reviewGroups: number
}

export function totals(a: readonly Entry[], b: readonly Entry[], r: Result): Totals[] {
  const by = new Map<string, Totals>()
  const of = (currency: string): Totals => {
    let t = by.get(currency)
    if (!t) {
      t = { currency, a: 0, b: 0, countA: 0, countB: 0, onlyA: 0, onlyB: 0, countOnlyA: 0, countOnlyB: 0, matched: 0, review: 0, matchedA: 0, matchedB: 0, reviewA: 0, reviewB: 0, reviewGroups: 0 }
      by.set(currency, t)
    }
    return t
  }
  for (const e of a) {
    const t = of(e.currency)
    t.a += e.amount
    t.countA++
  }
  for (const e of b) {
    const t = of(e.currency)
    t.b += e.amount
    t.countB++
  }
  for (const { index } of r.onlyA) {
    const t = of(a[index].currency)
    t.onlyA += a[index].amount
    t.countOnlyA++
  }
  for (const { index } of r.onlyB) {
    const t = of(b[index].currency)
    t.onlyB += b[index].amount
    t.countOnlyB++
  }
  for (const g of r.groups) {
    const t = of((g.a.length ? a[g.a[0]] : b[g.b[0]]).currency)
    if (g.status === 'matched') {
      t.matched += g.difference
      t.matchedA += g.a.length
      t.matchedB += g.b.length
    } else {
      t.review += g.difference
      t.reviewA += g.a.length
      t.reviewB += g.b.length
      t.reviewGroups++
    }
  }
  return [...by.values()].sort((x, y) => y.countA + y.countB - x.countA - x.countB)
}
