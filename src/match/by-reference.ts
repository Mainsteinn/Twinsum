import { assign, clusters, type Edge } from './assign'
import { byDay, near } from './odds'
import { push, type Side, type State } from './state'

/** Passes that rely on a document number or another code that both files mention. */

/** One row to one row: a shared code and the same amount. */
export function pairByReference(s: State): void {
  const { a, b } = s
  const dayB = (j: number) => b.entries[j].day
  const found = new Map<number, Edge>()
  for (const [code, inA] of a.byCode) {
    const inB = b.byCode.get(code)
    if (!inB) continue
    // A number that comes back is a customer or a contract, so the date has to fit as well.
    const reach = inA.length === 1 && inB.length === 1 ? Infinity : s.settings.days
    const single = reach === Infinity || inA.length * inB.length <= 4
    const byAmount = new Map<number, number[]>()
    for (const j of inB) if (b.free[j]) push(byAmount, b.entries[j].amount, j)
    for (const list of byAmount.values()) list.sort(byDay(dayB))
    const weight = 1 + Math.max(0, s.codeRarity(code))
    for (const i of inA) {
      const x = a.entries[i]
      const list = a.free[i] ? byAmount.get(x.amount) : undefined
      if (!list) continue
      for (const j of near(list, dayB, x.day, single ? Infinity : reach)) {
        if (b.entries[j].currency !== x.currency) continue
        const key = i * b.size + j
        const edge = found.get(key)
        const apart = Math.abs(s.apart(i, j) ?? 30)
        if (edge) edge.score += weight
        else found.set(key, { a: i, b: j, score: weight + 1 / (1 + apart) })
      }
    }
  }
  for (const cluster of clusters([...found.values()], a.size, b.size)) {
    for (const e of assign(cluster)) s.take({ a: [e.a], b: [e.b] }, 'matched', 'reference', 'strong')
  }
}

/** One row to several, or several to several: rows that share codes and add up to the same amount. */
export function groupByReference(s: State): void {
  // The plainest case first: every open row that mentions one code, such as a payout number.
  const shared = [...s.a.byCode].filter(([code]) => s.b.byCode.has(code))
    .map(([code, inA]) => [code, inA.length * s.b.byCode.get(code)!.length] as const)
    .sort((x, y) => x[1] - y[1])
  for (const [code] of shared) balance(s, open(s.a, s.a.byCode.get(code)!), open(s.b, s.b.byCode.get(code)!))
  star(s, 'a')
  star(s, 'b')
}

const open = (side: Side, rows: number[]) => rows.filter((i) => side.free[i])

/** Takes the rows as one group when both sides come to the same sum. */
function balance(s: State, a: number[], b: number[]): boolean {
  if (!a.length || !b.length || a.length + b.length < 3) return false
  const { currency } = s.a.entries[a[0]]
  if (a.some((i) => s.a.entries[i].currency !== currency) || b.some((j) => s.b.entries[j].currency !== currency)) return false
  const total = s.sum(s.a, a)
  if (Math.abs(total - s.sum(s.b, b)) > s.allowed(total)) return false
  return s.take({ a, b }, 'matched', 'group-reference', 'strong')
}

/**
 * One payment that names several invoices. Starting from its rarest codes, the rows they lead to are collected
 * until they add up, so that a customer number shared by many rows cannot spoil the sum.
 */
function star(s: State, from: 'a' | 'b'): void {
  const hub = s[from]
  const rim = s[from === 'a' ? 'b' : 'a']
  for (let i = 0; i < hub.size; i++) {
    if (!hub.free[i]) continue
    const links = hub.codes[i].map((c) => rim.byCode.get(c)).filter((l): l is number[] => !!l && l.length <= 500).sort((x, y) => x.length - y.length)
    const rows = new Set<number>()
    for (let k = 0; k < links.length; k++) {
      for (const j of links[k]) if (rim.free[j]) rows.add(j)
      // Codes that are equally common count together.
      if (links[k + 1]?.length === links[k].length || rows.size < 2) continue
      const others = [...rows]
      if (from === 'a' ? balance(s, [i], others) : balance(s, others, [i])) break
    }
  }
}
