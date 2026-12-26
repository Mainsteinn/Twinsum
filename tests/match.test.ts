import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { dayOf } from '../src/core/dates'
import type { Prepared } from '../src/core/prepare'
import type { Entry } from '../src/core/types'
import { DEFAULTS, match } from '../src/match'
import { align, suggestSigns } from '../src/match/align'
import { apply, link, standing } from '../src/match/decide'
import { explain, explainOpen, period } from '../src/match/explain'
import { totals } from '../src/match/totals'
import type { Decision, Group, Result, Settings } from '../src/match/types'
import { score, SHAPES, world } from './world'

/** "12-04 100.00 INV-1 Some text", with _ for an empty reference. */
const list = (...lines: string[]): Entry[] => lines.map((l, k) => {
  const [date, amount, reference, ...text] = l.split(' ')
  const [m, d] = date.split('-').map(Number)
  return { row: k + 2, day: date === '_' ? null : dayOf(2026, m, d), amount: Math.round(Number(amount) * 100), currency: 'EUR', reference: reference === '_' ? '' : reference, text: text.join(' ') }
})
/** Enough unrelated rows for words and amounts to become telling. */
const filler = (n: number, from = 0): string[] => Array.from({ length: n }, (_, k) => `12-${String((k % 27) + 1).padStart(2, '0')} ${(37.13 + (k + from) * 91.37).toFixed(2)} _ Supplier${from + k} goods`)
const run = (a: Entry[], b: Entry[], settings: Partial<Settings> = {}, kept: Group[] = [], banned = new Set<string>()) =>
  match(a, b, 2, { ...DEFAULTS, ...settings }, kept, banned)
const brief = (r: Result) => r.groups.map((g) => `${g.status} ${g.rule} ${g.a.join('+')}=${g.b.join('+')}`)

describe('one row to one row', () => {
  it('matches by document number, however it is written and whenever it was paid', () => {
    const r = run(list('10-02 1200.00 INV-0042 Acme', '12-03 80.00 INV-0043 Blue'), list('12-01 1200.00 _ Payment invoice 42', '12-04 80.00 _ INV0043 thanks'))
    expect(brief(r)).toEqual(['matched reference 0=0', 'matched reference 1=1'])
  })
  it('matches by amount and date', () => {
    const r = run(list('12-01 1234.56 _ Rent', '12-05 99.10 _ Phone'), list('12-02 1234.56 _ IMMO KG', '12-05 99.10 _ TELCO'))
    expect(brief(r)).toEqual(['matched amount 0=0', 'matched amount 1=1'])
  })
  it('does not reach beyond the date window', () => {
    const r = run(list('12-01 1234.56 _ Rent'), list('12-12 1234.56 _ Rent'))
    expect(brief(r)).toEqual(['review late 0=0'])
  })
  it('lets the names decide between equal amounts', () => {
    const r = run(list('12-01 50.00 _ Harper Dental', '12-01 50.00 _ Novak Steel', ...filler(20)), list('12-01 50.00 _ NOVAK STEEL', '12-01 50.00 _ HARPER DENTAL', ...filler(20)))
    expect(brief(r).slice(0, 22)).toEqual(expect.arrayContaining(['matched amount 0=1', 'matched amount 1=0']))
  })
  it('asks when two rows fit equally well', () => {
    const r = run(list('12-03 100.00 _ Fuel'), list('12-02 100.00 _ Shell', '12-04 100.00 _ Esso'))
    expect(r.groups).toMatchObject([{ status: 'review', rule: 'amount', rivals: 1 }])
  })
  it('does not ask when the candidates are the same in every way', () => {
    const r = run(list('12-03 5.17 _ Fee', ...filler(9)), list('12-03 5.17 _ Fee', '12-03 5.17 _ Fee', ...filler(9)))
    expect(r.groups.filter((g) => g.status === 'review')).toEqual([])
    expect(r.onlyB).toMatchObject([{ kind: 'copy' }])
  })
  it('never matches two different documents by itself', () => {
    const r = run(list('12-03 100.00 INV-1001 Acme', '12-20 70.00 INV-1002 Acme'), list('12-03 100.00 INV-1002 Acme', '12-20 30.00 INV-1001 Acme'))
    expect(r.groups.filter((g) => g.status === 'matched')).toEqual([])
  })
  it('keeps currencies apart', () => {
    const a = list('12-03 100.00 INV-1 x')
    const b = list('12-03 100.00 INV-1 x').map((e) => ({ ...e, currency: 'USD' }))
    expect(run(a, b).groups).toEqual([])
  })
  it('accepts a difference only when allowed', () => {
    const [a, b] = [list('12-03 100.17 _ Acme'), list('12-03 100.15 _ Acme')]
    expect(brief(run(a, b))).toEqual(['review difference 0=0'])
    expect(brief(run(a, b, { tolerance: 5 }))).toEqual(['matched tolerance 0=0'])
    expect(brief(run(a, b, { percent: 1 }))).toEqual(['matched tolerance 0=0'])
  })
  it('finds a double payment and names the row it repeats', () => {
    const b = list('12-03 100.00 INV-77 Acme', '12-09 100.00 INV-77 Acme')
    const r = run(list('12-03 100.00 INV-77 Acme'), b)
    expect(brief(r)).toEqual(['matched reference 0=0'])
    expect(r.onlyB).toEqual([{ index: 1, kind: 'copy', twin: 0 }])
    expect(explainOpen(r.onlyB[0], b, null)).toContain('Repeats row 2')
  })
})

describe('one row to several', () => {
  it('one payment that lists its invoices', () => {
    const r = run(list('11-02 100.00 INV-2001 Acme', '11-09 250.50 INV-2002 Acme', '11-20 19.99 INV-2003 Acme', '11-21 19.99 INV-2004 Acme'), list('12-01 370.49 _ ACME 2001, 2002, 2003'))
    expect(brief(r)).toEqual(['matched group-reference 0+1+2=0'])
  })
  it('one payout that covers many orders', () => {
    const r = run(list('12-05 142.10 PO-778812 Payout'), list('12-01 50.00 778812 a', '12-02 97.35 778812 b', '12-02 -5.25 778812 fee', '12-02 10.00 778813 c'))
    expect(brief(r)).toEqual(['matched group-reference 0=0+1+2'])
  })
  it('a deposit of the takings of a weekend', () => {
    const r = run(list('12-07 311.35 _ Cash deposit'), list('12-04 100.10 _ Sale 1', '12-05 61.25 _ Sale 2', '12-06 150.00 _ Sale 3', '12-08 75.40 _ Sale 4'))
    expect(brief(r)).toEqual(['matched group-day 0=0+1+2'])
  })
  it('only proposes a sum without any other evidence', () => {
    const a = list('12-10 481.27 _ Collective payment')
    const b = list('12-08 100.11 _ q', '12-09 81.95 _ w', '12-11 381.16 _ e', '12-12 55.55 _ r')
    expect(run(a, b).groups).toMatchObject([{ status: 'review', rule: 'group-sum', a: [0], b: [0, 2], strength: 'strong' }])
    expect(run(a, b, { groupSize: 1 }).groups).toEqual([])
  })
})

describe('near misses wait for a person', () => {
  const one = (x: string, y: string) => brief(run(list(x), list(y)))
  it('names the slip', () => {
    expect(one('12-03 1254.30 INV-9 a', '12-03 1524.30 INV-9 a')).toEqual(['review digits 0=0'])
    expect(one('12-03 1254.30 _ a', '12-03 1524.30 _ b')).toEqual(['review digits 0=0'])
    expect(one('12-03 125.43 _ a', '12-03 1254.30 _ b')).toEqual(['review shifted 0=0'])
    expect(one('12-03 125.43 _ a', '12-04 -125.43 _ b')).toEqual(['review sign 0=0'])
    expect(one('12-03 1000.00 INV-9 a', '12-04 985.00 INV-9 b')).toEqual(['review difference 0=0'])
  })
  it('pairs an entry with its reversal', () => {
    const r = run(list('12-03 310.20 INV-9 Acme', '12-05 -310.20 INV-9 Acme reversal'), list('12-03 42.00 _ other'))
    expect(brief(r)).toEqual(['review offset 0+1='])
  })
})

describe('open rows', () => {
  it('says why', () => {
    const a = list('12-01 10.01 _ a', '12-10 20.02 _ b', '12-20 30.03 _ c', '12-31 7.77 _ z', '_ 8.88 _ u')
    const b = list('12-01 10.01 _ a', '12-10 -2.50 _ Monthly service charge', '12-20 30.03 _ c')
    const r = run(a, b, { days: 3 })
    expect(r.onlyA.map((o) => o.kind)).toEqual(['none', 'outside', 'undated'])
    expect(r.onlyB.map((o) => o.kind)).toEqual(['charge'])
    expect(explainOpen(r.onlyA[1], a, period(b))).toContain('1 Dec 2026 to 20 Dec 2026')
  })
})

describe('two files with different habits', () => {
  const file = (entries: Entry[], currencies: string[], scale = 2): Prepared =>
    ({ entries, scale, currencies, findings: [], skipped: { heading: [], total: [], balance: [], 'no-amount': [], zero: [], unreadable: [] }, opening: null, closing: null })
  const a = list('12-01 10.01 _ a', '12-02 20.02 _ b', '12-03 -5.00 _ c')
  it('notices reversed signs', () => {
    const b = file(a.map((e) => ({ ...e, amount: -e.amount })), ['EUR'])
    expect(suggestSigns(file(a, ['EUR']), b)).toBe('reversed')
    expect(align(file(a, ['EUR']), b, 'reversed').b.map((e) => e.amount)).toEqual(a.map((e) => e.amount))
    expect(suggestSigns(file(a, ['EUR']), file(a, ['EUR']))).toBe('same')
  })
  it('notices a file without signs', () => {
    const mixed = list('12-01 10.01 _ a', '12-02 -20.02 _ b', '12-03 -5.00 _ c', '12-03 6.00 _ d', '12-04 -7.10 _ e', '12-04 8.10 _ f')
    const plain = mixed.map((e) => ({ ...e, amount: Math.abs(e.amount) }))
    expect(suggestSigns(file(mixed, ['EUR']), file(plain, ['EUR']))).toBe('ignore')
  })
  it('brings decimals and currency names together', () => {
    const x = file(a.map((e) => ({ ...e, currency: '$' })), ['$'])
    const y = file(a.map((e) => ({ ...e, amount: e.amount * 10, currency: 'CAD' })), ['CAD'], 3)
    const both = align(x, y, 'same')
    expect(both.scale).toBe(3)
    expect(both.a).toEqual(both.b)
  })
})

describe('decisions', () => {
  const a = list('12-03 100.00 _ Fuel', '12-04 70.00 _ Food', '12-05 11.11 _ x')
  const b = list('12-02 100.00 _ Shell', '12-04 100.00 _ Esso', '12-05 11.11 _ x')
  const base = run(a, b)
  const review = base.groups.find((g) => g.status === 'review')!
  it('accepts, links, undoes and replays', () => {
    const accepted = apply(base, [{ kind: 'accept', group: review }])
    expect(accepted.groups.filter((g) => g.status === 'review')).toEqual([])
    const by = link(a, b, { a: [0, 1], b: [0, 1] })!
    expect(by.difference).toBe(-3000)
    const linked = apply(base, [{ kind: 'accept', group: review }, { kind: 'link', group: by }])
    expect(brief(linked)).toEqual(['matched amount 2=2', 'matched manual 0+1=0+1'])
    const undone = apply(base, [{ kind: 'link', group: by }, { kind: 'undo', group: by }])
    expect(undone.onlyA.map((o) => o.kind)).toEqual(['undone', 'undone'])
    expect(apply(base, [])).toBe(base)
  })
  it('carries over to a new run', () => {
    const { kept, banned } = standing([{ kind: 'undo', group: review }])
    expect(brief(run(a, b, {}, kept, banned))).not.toContain(brief({ ...base, groups: [review] })[0])
    const again = standing([{ kind: 'undo', group: review }, { kind: 'accept', group: review }])
    expect(run(a, b, { days: 0 }, again.kept, again.banned).groups[0]).toMatchObject({ a: review.a, b: review.b, confirmed: true })
  })
})

describe('explanations', () => {
  it('can be checked by a person', () => {
    const a = list('12-03 1200.00 INV-0042 Acme Industrial', '12-03 77.31 _ Harper Dental')
    const b = list('12-05 1200.00 _ ACME INV 42', '12-03 77.31 _ HARPER D.')
    const r = run(a, b)
    expect(r.groups.map((g) => explain(g, a, b, 2))).toEqual([
      ['The same amount', 'Both name INV-0042', '2 days apart'],
      ['The same amount', 'The same day', 'Both mention Harper'],
    ])
  })
})

/** Every row must be in exactly one place, and the bridge between the totals must close. */
function sound(a: Entry[], b: Entry[], r: Result): void {
  const places = (side: 'a' | 'b', open: { index: number }[]) => [...r.groups.flatMap((g) => g[side]), ...open.map((o) => o.index)].sort((x, y) => x - y)
  expect(places('a', r.onlyA)).toEqual(a.map((_, i) => i))
  expect(places('b', r.onlyB)).toEqual(b.map((_, i) => i))
  for (const t of totals(a, b, r)) {
    expect(t.a - t.b).toBe(t.matched + t.review + t.onlyA - t.onlyB)
    expect(t.countA).toBe(t.matchedA + t.reviewA + t.countOnlyA)
    expect(t.countB).toBe(t.matchedB + t.reviewB + t.countOnlyB)
  }
}

describe('no row is ever lost', () => {
  const entry = fc.record({
    day: fc.option(fc.integer({ min: 20600, max: 20630 }), { freq: 9 }),
    amount: fc.oneof(fc.integer({ min: -30, max: 30 }).map((n) => n * 500), fc.integer({ min: -99999, max: 99999 })).filter((n) => n !== 0),
    currency: fc.constantFrom('EUR', 'EUR', 'EUR', 'USD'),
    reference: fc.constantFrom('', '', 'INV-1', 'INV-2', 'INV-3', '4711', 'X99120'),
    text: fc.constantFrom('', 'Acme', 'Acme 4711', 'INV-1 INV-2', 'Blue harbor', 'BLUE HARBOR INV 3', 'fee', 'payment'),
  })
  const entries = fc.array(entry, { maxLength: 40 }).map((l) => l.map((e, k): Entry => ({ ...e, row: k + 2 })))
  const settings = fc.record({ days: fc.integer({ min: 0, max: 10 }), tolerance: fc.constantFrom(0, 0, 5, 200), percent: fc.constantFrom(0, 0, 2), groupSize: fc.constantFrom(1, 4, 8) })

  it('for any two files, settings and decisions', async () => {
    await fc.assert(fc.property(entries, entries, settings, fc.array(fc.nat(), { maxLength: 8 }), (a, b, set, picks) => {
      let r = match(a, b, 2, set)
      sound(a, b, r)
      const base = r
      const decisions: Decision[] = []
      for (const p of picks) {
        const group = r.groups[p % (r.groups.length || 1)]
        if (p % 3 === 0 && (r.onlyA.length || r.onlyB.length)) {
          const group = link(a, b, { a: r.onlyA.slice(0, p % 4).map((o) => o.index), b: r.onlyB.slice(0, 1 + (p % 2)).map((o) => o.index) })
          if (group) decisions.push({ kind: 'link', group })
        } else if (group) decisions.push({ kind: p % 3 === 1 ? 'accept' : 'undo', group })
        r = apply(base, decisions)
        sound(a, b, r)
      }
      const { kept, banned } = standing(decisions)
      const again = match(a, b, 2, set, kept, banned)
      sound(a, b, again)
      sound(a, b, apply(again, decisions))
    }), { numRuns: 400 })
  })
})

describe('accuracy on files whose true answer is known', () => {
  for (const [name, shape] of Object.entries(SHAPES)) {
    it(name, () => {
      let [right, wrong, found, groups] = [0, 0, 0, 0]
      for (let seed = 1; seed <= (shape.rows > 1000 ? 1 : 6); seed++) {
        const w = world(seed, shape)
        const r = run(w.a, w.b)
        sound(w.a, w.b, r)
        const s = score(w, r.groups)
        right += s.matched
        wrong += s.wrong
        found += s.matched + s.proposed
        groups += s.groups
      }
      expect(wrong / (right + wrong)).toBeLessThan(0.003)
      expect(found / groups).toBeGreaterThan(0.95)
    })
  }
})
