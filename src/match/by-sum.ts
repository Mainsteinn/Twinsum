import { byDay, near, type Odds } from './odds'
import { push, type Side, type State } from './state'
import { findSums, luck } from './sums'

/** Passes in which one row equals several rows of the other file. */

/** Longest stretch of days that is paid out in one go, such as a weekend or a week. */
const STRETCH = 7

/**
 * Whole days of takings: all open rows of one day, or of a few days in a row, add up to one amount.
 * The rows are not picked freely, so a hit is hardly ever a coincidence.
 */
export function groupByDay(s: State, odds: Odds): void {
  for (const [one, many] of [['a', 'b'], ['b', 'a']] as const) {
    const rim = s[many]
    const pools = new Map<string, number[]>()
    const kinds = new Map<string, number[]>()
    for (const j of rim.open()) {
      const e = rim.entries[j]
      if (e.day === null) continue
      push(pools, `${e.currency}|`, j)
      push(kinds, `${e.currency}|${e.text.toLowerCase().replace(/\d+/g, '#').slice(0, 40)}`, j)
    }
    // Rows of one kind, such as card sales, are paid out together too.
    for (const [key, rows] of [...kinds].sort((x, y) => y[1].length - x[1].length).slice(0, 200)) {
      if (rows.length > 2 && rows.length < pools.get(`${key.split('|')[0]}|`)!.length) pools.set(key, rows)
    }
    const stretches = new Map<string, { from: number; to: number; rows: number[] }[]>()
    let made = 0
    let first = Infinity
    let last = -Infinity
    for (const [key, rows] of pools) {
      const days = new Map<number, number[]>()
      for (const j of rows) push(days, rim.entries[j].day!, j)
      const dates = [...days.keys()].sort((x, y) => x - y)
      first = Math.min(first, dates[0])
      last = Math.max(last, dates[dates.length - 1])
      for (let k = 0; k < dates.length; k++) {
        const taken: number[] = []
        let sum = 0
        for (let n = k; n < dates.length && dates[n] < dates[k] + STRETCH; n++) {
          for (const j of days.get(dates[n])!) {
            taken.push(j)
            sum += rim.entries[j].amount
          }
          if (taken.length < 2) continue
          push(stretches, `${key.split('|')[0]}|${sum}`, { from: dates[k], to: dates[n], rows: taken.slice() })
          made++
          if (made > 200_000) return
        }
      }
    }
    if (!made) continue
    const reach = s.settings.days
    // Stretches that one row could mean, on average.
    const nearby = Math.min(made, (made * (2 * reach + STRETCH)) / Math.max(1, last - first + 1))
    for (const i of s[one].open()) {
      const e = s[one].entries[i]
      if (e.day === null) continue
      const gap = (g: { from: number; to: number }) => (e.day! < g.from ? g.from - e.day! : e.day! > g.to ? e.day! - g.to : 0)
      const fits = (stretches.get(`${e.currency}|${e.amount}`) ?? [])
        .filter((g) => gap(g) <= reach && g.rows.every((j) => rim.free[j]))
        .sort((x, y) => gap(x) - gap(y) || x.rows.length - y.rows.length)
      if (!fits.length) continue
      const sure = 1 / (1 + nearby * odds.chance(e.amount))
      const link = one === 'a' ? { a: [i], b: fits[0].rows } : { a: fits[0].rows, b: [i] }
      if (sure >= 0.95) s.take(link, 'matched', 'group-day', sure >= 0.995 ? 'strong' : 'fair')
      else if (sure >= 0.5) s.take(link, 'review', 'group-day', 'weak', fits.length - 1)
    }
  }
}

/** Days before or after a payment in which the rows of the same customer are still searched. */
const FAR = 180

/**
 * One amount that equals the sum of a few open rows. Such a sum can always be a coincidence,
 * so these are only proposed, and only as deep as the numbers can tell chance from cause.
 */
export function groupBySum(s: State): void {
  if (s.settings.groupSize < 2) return
  // The least doubtful sums first, so that they are not broken up by weaker ones.
  for (const limit of [0.001, 0.03]) {
    for (const [one, many] of [['a', 'b'], ['b', 'a']] as const) {
      const hub = s[one]
      const rim = s[many]
      const byWord = new Map<string, number[]>()
      for (const j of rim.open()) {
        for (const w of rim.words[j]) push(byWord, w, j)
        for (const c of rim.codes[j]) push(byWord, c, j)
      }
      const day = (j: number) => rim.entries[j].day
      const all = rim.open().sort(byDay(day))
      const targets = hub.open().sort((x, y) => Math.abs(hub.entries[y].amount) - Math.abs(hub.entries[x].amount))
      for (const i of targets) {
        if (!hub.free[i]) continue
        const e = hub.entries[i]
        const related = new Set<number>()
        for (const w of [...hub.words[i], ...hub.codes[i]]) {
          const rows = byWord.get(w)
          if (rows && rows.length <= 400 && s.rarity(w) > 1.5) for (const j of rows) related.add(j)
        }
        const pools = [
          [...related].filter((j) => e.day === null || day(j) === null || Math.abs(day(j)! - e.day) <= FAR),
          near(all, day, e.day, s.settings.days, 400),
        ]
        for (const pool of pools) if (search(s, one, i, pool, limit)) break
        if (s.budget.steps <= 0) return
      }
    }
  }
}

function search(s: State, one: 'a' | 'b', i: number, pool: number[], limit: number): boolean {
  const rim: Side = s[one === 'a' ? 'b' : 'a']
  const e = s[one].entries[i]
  const sign = Math.sign(e.amount)
  const target = Math.abs(e.amount)
  const rows = pool.filter((j) => rim.free[j] && rim.entries[j].currency === e.currency && Math.sign(rim.entries[j].amount) === sign)
  if (rows.length < 2) return false
  const values = rows.map((j) => Math.abs(rim.entries[j].amount))
  const chances = luck(values, target, s.dust, s.settings.groupSize)
  const deep = chances.filter((c) => c <= limit).length
  if (!deep) return false
  const budget = { steps: Math.min(40_000, s.budget.steps) }
  const before = budget.steps
  const sums = findSums(values, target, s.dust, deep + 1, 4, budget)
  s.budget.steps -= before - budget.steps
  if (!sums.length) return false
  const spread = (set: number[]) => set.reduce((n, k) => n + Math.abs((rim.entries[rows[k]].day ?? e.day ?? 0) - (e.day ?? 0)), 0)
  sums.sort((x, y) => spread(x) - spread(y))
  const found = sums[0].map((k) => rows[k])
  const chance = chances[found.length - 2]
  const strength = sums.length > 1 ? 'weak' : chance < 0.001 ? 'strong' : chance < 0.01 ? 'fair' : 'weak'
  return s.take(one === 'a' ? { a: [i], b: found } : { a: found, b: [i] }, 'review', 'group-sum', strength, sums.length - 1)
}
