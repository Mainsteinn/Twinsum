import { assign, clusters, type Edge } from './assign'
import { ALONE, byDay, near, type Odds } from './odds'
import { push, type State } from './state'
import type { Group, Rule } from './types'

/** A pair that could be one payment, with how much speaks for it. */
interface Candidate extends Edge {
  weight: number
  conflict: Group['conflict']
}

/** Below this certainty a person should look at the pair. */
const SURE = 0.95

/** Pairs with the same amount and close dates. The descriptions decide between several candidates. */
export function pairByAmount(s: State, odds: Odds): void {
  settle(s, odds, 'amount', (amount) => [amount], () => 1)
}

/** Pairs that differ by no more than the person allows. */
export function pairWithinTolerance(s: State, odds: Odds): void {
  const amounts = [...new Set(s.b.open().map((j) => s.b.entries[j].amount))].sort((x, y) => x - y)
  const from = (x: number) => {
    let lo = 0
    let hi = amounts.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (amounts[mid] < x) lo = mid + 1
      else hi = mid
    }
    return lo
  }
  settle(s, odds, 'tolerance', (amount) => {
    const room = s.allowed(amount)
    const out: number[] = []
    for (let k = from(amount - room); room && k < amounts.length && amounts[k] <= amount + room && out.length < 200; k++) {
      if (amounts[k] !== amount) out.push(amounts[k])
    }
    return out
  }, (amount) => 2 * s.allowed(amount) + 1)
}

/** Weighs every pair with a wanted amount, picks the best set of pairs and decides which of them are certain. */
function settle(s: State, odds: Odds, rule: Rule, wanted: (amount: number) => number[], width: (amount: number) => number): void {
  const { a, b } = s
  const reach = s.settings.days
  const dayA = (i: number) => a.entries[i].day
  const dayB = (j: number) => b.entries[j].day
  const buckets = new Map<string, number[]>()
  for (const j of b.open()) push(buckets, `${b.entries[j].currency}|${b.entries[j].amount}`, j)
  for (const list of buckets.values()) list.sort(byDay(dayB))

  const candidates: Candidate[] = []
  const totalA = new Float64Array(a.size)
  const totalB = new Float64Array(b.size)
  for (const i of a.open()) {
    const x = a.entries[i]
    for (const amount of wanted(x.amount)) {
      for (const j of near(buckets.get(`${x.currency}|${amount}`) ?? [], dayB, x.day, reach)) {
        const conflict = s.conflict(i, j)
        const shared = !conflict && a.codes[i].some((c) => b.codes[j].includes(c))
        const off = Math.abs(x.amount - amount)
        const weight = odds.lag(s.apart(i, j)) * s.likeness(i, j) * (conflict === 'document' ? 0.02 : shared ? 20 : 1) * (off ? 1 - (0.5 * off) / s.allowed(x.amount) : 1)
        candidates.push({ a: i, b: j, weight, conflict, score: 0 })
        totalA[i] += weight
        totalB[j] += weight
      }
    }
  }
  if (!candidates.length) return
  /** Rows that would fit by accident, weighed against the chance that the payment has no partner at all. */
  const noise = (which: 'a' | 'b', day: number | null, amount: number) => odds.around(which, day, reach) * odds.chance(amount) * width(amount) * ALONE
  const noiseA = new Map<number, number>()
  const noiseB = new Map<number, number>()
  for (const c of candidates) {
    if (!noiseA.has(c.a)) noiseA.set(c.a, noise('b', dayA(c.a), a.entries[c.a].amount))
    if (!noiseB.has(c.b)) noiseB.set(c.b, noise('a', dayB(c.b), b.entries[c.b].amount))
    c.score = Math.log1p(c.weight / Math.max(noiseA.get(c.a)!, noiseB.get(c.b)!, 1e-9))
  }
  for (const cluster of clusters(candidates, a.size, b.size)) {
    const picked = assign(cluster) as Candidate[]
    // When every row finds a partner, it does not matter much who goes with whom.
    const complete = picked.length === cluster.rowsA && picked.length === cluster.rowsB
    const ofA = new Map<number, Candidate[]>()
    const ofB = new Map<number, Candidate[]>()
    for (const c of cluster.edges as Candidate[]) {
      push(ofA, c.a, c)
      push(ofB, c.b, c)
    }
    for (const c of picked) {
      const allA = totalA[c.a] + noiseA.get(c.a)!
      const allB = totalB[c.b] + noiseB.get(c.b)!
      let sure = Math.min(c.weight / allA, c.weight / allB)
      let rivals = 0
      if (sure < SURE && cluster.edges.length > 1) {
        let twinsA = 0
        let twinsB = 0
        for (const o of ofA.get(c.a)!) {
          if (o === c) continue
          if (s.twins(b, o.b, c.b)) twinsA += o.weight
          else if (o.weight > 0.2 * c.weight) rivals++
        }
        for (const o of ofB.get(c.b)!) {
          if (o === c) continue
          if (s.twins(a, o.a, c.a)) twinsB += o.weight
          else if (o.weight > 0.2 * c.weight) rivals++
        }
        sure = Math.min((c.weight + twinsA) / allA, (c.weight + twinsB) / allB)
        if (complete) sure = Math.max(sure, Math.min(totalA[c.a] / allA, totalB[c.b] / allB))
      }
      if (sure >= SURE && !c.conflict) s.take({ a: [c.a], b: [c.b] }, 'matched', rule, sure >= 0.99 ? 'strong' : 'fair')
      else if (sure >= 0.15) s.take({ a: [c.a], b: [c.b] }, 'review', rule, sure >= 0.6 && !c.conflict ? 'fair' : 'weak', rivals, c.conflict)
    }
  }
}

/** Learns from pairs that leave no doubt how far apart the dates usually are and how well the descriptions agree. */
export function learn(s: State, odds: Odds): void {
  const sure = s.groups.filter((g) => g.a.length === 1 && g.b.length === 1).map((g) => [g.a[0], g.b[0]])
  const once = (which: 'a' | 'b') => {
    const seen = new Map<number, number>()
    s[which].entries.forEach((e, i) => seen.set(e.amount, seen.has(e.amount) ? -1 : i))
    return seen
  }
  const inB = once('b')
  for (const [amount, i] of once('a')) {
    const j = inB.get(amount) ?? -1
    if (i >= 0 && j >= 0 && s.a.free[i] && s.b.free[j] && odds.chance(amount) < 1e-4 && Math.abs(s.apart(i, j) ?? 0) <= s.settings.days) sure.push([i, j])
  }
  for (const [i, j] of sure) odds.learn(s.apart(i, j))
  const sample = sure.slice(0, 2000)
  const strange = sample.filter(([i, j]) => s.likeness(i, j) < 0.5).length
  s.strangers = Math.min(0.6, Math.max(0.01, (strange + 0.5) / (sample.length + 5)))
}
