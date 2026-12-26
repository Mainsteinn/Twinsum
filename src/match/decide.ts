import type { Entry } from '../core/types'
import { keyOf, type Decision, type Group, type Link, type Open, type Result } from './types'

/** Replays the decisions of the person on top of a result. Every row still ends up in exactly one place. */
export function apply(base: Result, decisions: readonly Decision[]): Result {
  if (!decisions.length) return base
  const groups = new Map(base.groups.map((g) => [keyOf(g), g]))
  const open = { a: new Map(base.onlyA.map((o) => [o.index, o])), b: new Map(base.onlyB.map((o) => [o.index, o])) }
  const holder = { a: new Map<number, string>(), b: new Map<number, string>() }
  const hold = (key: string, g: Link) => {
    for (const i of g.a) holder.a.set(i, key)
    for (const j of g.b) holder.b.set(j, key)
  }
  for (const [key, g] of groups) hold(key, g)

  const release = (key: string) => {
    const g = groups.get(key)
    if (!g) return
    groups.delete(key)
    for (const side of ['a', 'b'] as const) {
      for (const i of g[side]) {
        holder[side].delete(i)
        open[side].set(i, { index: i, kind: 'undone' })
      }
    }
  }
  for (const d of decisions) {
    const key = keyOf(d.group)
    if (d.kind === 'undo') {
      release(key)
      continue
    }
    for (const side of ['a', 'b'] as const) {
      for (const i of d.group[side]) {
        const at = holder[side].get(i)
        if (at !== undefined && at !== key) release(at)
        open[side].delete(i)
      }
    }
    groups.set(key, { ...d.group, status: 'matched', confirmed: true })
    hold(key, d.group)
  }
  const sorted = (m: Map<number, Open>) => [...m.values()].sort((x, y) => x.index - y.index)
  return { groups: [...groups.values()], onlyA: sorted(open.a), onlyB: sorted(open.b) }
}

/** What a new run has to respect: groups that stand, and groups that must not come back. */
export function standing(decisions: readonly Decision[]): { kept: Group[]; banned: Set<string> } {
  const kept = new Map<string, Group>()
  const banned = new Set<string>()
  for (const d of decisions) {
    const key = keyOf(d.group)
    if (d.kind === 'undo') {
      kept.delete(key)
      banned.add(key)
      continue
    }
    banned.delete(key)
    for (const [k, g] of kept) if (g.a.some((i) => d.group.a.includes(i)) || g.b.some((j) => d.group.b.includes(j))) kept.delete(k)
    kept.set(key, { ...d.group, status: 'matched', confirmed: true })
  }
  return { kept: [...kept.values()], banned }
}

/** A group made by hand, or null when the rows are in different currencies and cannot be compared. */
export function link(a: readonly Entry[], b: readonly Entry[], rows: Link): Group | null {
  if (new Set([...rows.a.map((i) => a[i].currency), ...rows.b.map((j) => b[j].currency)]).size !== 1) return null
  const sum = (list: readonly Entry[], at: number[]) => at.reduce((s, i) => s + list[i].amount, 0)
  return { ...rows, status: 'matched', rule: 'manual', difference: sum(a, rows.a) - sum(b, rows.b), strength: 'strong', rivals: 0, confirmed: true }
}
