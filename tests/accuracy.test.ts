import { afterAll, describe, expect, it } from 'vitest'
import { DEFAULTS, match } from '../src/match'
import { score, SHAPES, world } from './world'

/**
 * Compares files whose true answer is known, about 6,000 payments of each kind.
 * `npm run accuracy` prints the table that the README shows.
 */
describe('accuracy on files whose true answer is known', () => {
  const table: Record<string, Record<string, string>> = {}
  const share = (part: number, whole: number) => `${((100 * part) / whole).toFixed(2)}%`
  for (const [name, shape] of Object.entries(SHAPES)) {
    it(name, () => {
      let [groups, right, wrong, proposed] = [0, 0, 0, 0]
      for (let seed = 1; groups < 6000; seed++) {
        const w = world(seed, shape)
        const s = score(w, match(w.a, w.b, 2, DEFAULTS).groups)
        groups += s.groups
        right += s.matched
        wrong += s.wrong
        proposed += s.proposed
      }
      table[name] = { 'matches that are right': share(right, right + wrong), 'matched by itself': share(right, groups), 'proposed for review': share(proposed, groups), 'left to the person': share(groups - right - proposed, groups) }
      expect(wrong / (right + wrong)).toBeLessThan(0.002)
      expect((right + proposed) / groups).toBeGreaterThan(0.95)
    })
  }
  afterAll(() => {
    if (process.env.npm_lifecycle_event === 'accuracy') console.table(table)
  })
})
