import type { Prepared } from '../core/prepare'
import type { Entry } from '../core/types'
import type { Signs } from './types'

export interface Aligned {
  a: Entry[]
  b: Entry[]
  scale: number
}

/** Brings two files to the same number of decimals, the same currency names and the same meaning of plus and minus. */
export function align(a: Prepared, b: Prepared, signs: Signs): Aligned {
  const scale = Math.max(a.scale, b.scale)
  const names = currencyNames(a.currencies, b.currencies)
  const turn = (p: Prepared, flip: boolean): Entry[] => {
    const factor = 10 ** (scale - p.scale)
    return p.entries.map((e) => {
      const amount = e.amount * factor
      return { ...e, amount: (signs === 'ignore' ? Math.abs(amount) : flip ? -amount : amount) || 0, currency: names.get(e.currency) ?? e.currency }
    })
  }
  return { a: turn(a, false), b: turn(b, signs === 'reversed'), scale }
}

/** Codes that a bare symbol, or nothing at all, may stand for. */
const MEANS: Record<string, RegExp> = { '': /./, $: /^(USD|CAD|AUD|NZD|SGD|HKD|MXN|ARS|CLP|COP)$/, '¥': /^(JPY|CNY)$/, kr: /^(SEK|NOK|DKK|ISK)$/ }

/** One file often leaves out the currency or writes "$". When the other file leaves only one meaning, that one is used. */
function currencyNames(a: string[], b: string[]): Map<string, string> {
  const names = new Map<string, string>()
  for (const [mine, other] of [[a, b], [b, a]]) {
    for (const c of mine) {
      if (!(c in MEANS) || other.includes(c)) continue
      const options = other.filter((o) => MEANS[c].test(o))
      if (options.length === 1) names.set(c, options[0])
    }
  }
  return names
}

/** Many ledgers book money out as positive while the bank shows it as negative. The amounts themselves show which reading fits. */
export function suggestSigns(a: Prepared, b: Prepared): Signs {
  const scale = Math.max(a.scale, b.scale)
  const tally = (p: Prepared) => {
    const m = new Map<number, number>()
    for (const e of p.entries) {
      const v = e.amount * 10 ** (scale - p.scale)
      m.set(v, (m.get(v) ?? 0) + 1)
    }
    return m
  }
  const [x, y] = [tally(a), tally(b)]
  let same = 0
  let reversed = 0
  let either = 0
  const sizes = new Set([...x.keys()].map(Math.abs))
  for (const v of sizes) {
    const [ap, an, bp, bn] = [x.get(v) ?? 0, x.get(-v) ?? 0, y.get(v) ?? 0, y.get(-v) ?? 0]
    same += Math.min(ap, bp) + Math.min(an, bn)
    reversed += Math.min(ap, bn) + Math.min(an, bp)
    either += Math.min(ap + an, bp + bn)
  }
  const oneSided = (p: Prepared) => p.entries.every((e) => e.amount > 0) || p.entries.every((e) => e.amount < 0)
  if (either >= 3 && either > 1.4 * Math.max(same, reversed) && oneSided(a) !== oneSided(b)) return 'ignore'
  return reversed >= 2 && reversed > 2 * same ? 'reversed' : 'same'
}
