import type { Entry } from '../core/types'
import { learn, pairByAmount, pairWithinTolerance } from './by-amount'
import { groupByReference, pairByReference } from './by-reference'
import { groupByDay, groupBySum } from './by-sum'
import { explainOpen } from './leftovers'
import { amountMismatches, offsets, referenceMismatches } from './near-miss'
import { Odds } from './odds'
import { State } from './state'
import type { Group, Result, Settings } from './types'

export const DEFAULTS: Settings = { days: 5, tolerance: 0, percent: 0, groupSize: 8 }

/**
 * Finds what belongs together in two lists of entries. The passes run from the most certain evidence to the least,
 * and every row ends up in exactly one place: a group, or one of the two lists of open rows.
 */
export function match(
  a: readonly Entry[], b: readonly Entry[], scale: number, settings: Settings,
  /** Groups that the person made or confirmed, which are left as they are. */
  kept: readonly Group[] = [],
  /** Keys of groups that the person has undone. */
  banned: ReadonlySet<string> = new Set(),
): Result {
  const s = new State(a, b, scale, settings, banned)
  for (const g of kept) {
    for (const i of g.a) s.a.free[i] = 0
    for (const j of g.b) s.b.free[j] = 0
    s.groups.push(g)
  }
  pairByReference(s)
  groupByReference(s)
  const odds = new Odds(s)
  learn(s, odds)
  pairByAmount(s, odds)
  if (settings.tolerance || settings.percent || s.dust) pairWithinTolerance(s, odds)
  groupByDay(s, odds)
  offsets(s, odds)
  referenceMismatches(s)
  groupBySum(s)
  amountMismatches(s, odds)
  return { groups: s.groups, ...explainOpen(s) }
}
