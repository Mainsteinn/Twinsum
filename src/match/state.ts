import { codes, fold, sameWord, words } from '../core/text'
import type { Entry } from '../core/types'
import type { Budget } from './sums'
import { keyOf, type Group, type Link, type Rule, type Settings, type Strength } from './types'

export const push = <K, V>(map: Map<K, V[]>, key: K, value: V): void => {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}

/** One file, with the lookups that matching needs. */
export class Side {
  readonly size: number
  readonly free: Uint8Array
  readonly codes: string[][]
  /** Rows that mention a code. */
  readonly byCode = new Map<string, number[]>()
  private wordLists: string[][] | null = null
  private wordCounts: Map<string, number> | null = null

  constructor(readonly entries: readonly Entry[]) {
    this.size = entries.length
    this.free = new Uint8Array(this.size).fill(1)
    this.codes = entries.map((e) => codes(e.reference, e.text, e.day))
    this.codes.forEach((list, i) => list.forEach((c) => push(this.byCode, c, i)))
  }

  get words(): string[][] {
    return (this.wordLists ??= this.entries.map((e) => words(e.text)))
  }

  /** How many rows contain a word. */
  uses(word: string): number {
    if (!this.wordCounts) {
      this.wordCounts = new Map()
      for (const list of this.words) for (const w of list) this.wordCounts.set(w, (this.wordCounts.get(w) ?? 0) + 1)
    }
    return this.wordCounts.get(word) ?? 0
  }

  open(): number[] {
    const out: number[] = []
    for (let i = 0; i < this.size; i++) if (this.free[i]) out.push(i)
    return out
  }
}

export class State {
  readonly a: Side
  readonly b: Side
  readonly groups: Group[] = []
  readonly budget: Budget = { steps: 4_000_000 }
  /** Less than one cent, for files that carry more than two decimals. */
  readonly dust: number
  /** How often a true pair names two different parties. Learnt from pairs that leave no doubt. */
  strangers = 0.1

  constructor(a: readonly Entry[], b: readonly Entry[], readonly scale: number, readonly settings: Settings, readonly banned: ReadonlySet<string>) {
    this.a = new Side(a)
    this.b = new Side(b)
    this.dust = 10 ** Math.max(0, scale - 2) - 1
  }

  /** The difference that the person accepts for an amount of this size. */
  allowed(amount: number): number {
    return Math.max(this.dust, this.settings.tolerance, Math.floor((Math.abs(amount) * this.settings.percent) / 100))
  }

  sum(side: Side, rows: number[]): number {
    return rows.reduce((s, i) => s + side.entries[i].amount, 0)
  }

  /** Records a group and takes its rows out of the search. Refuses a group that the person has undone before. */
  take(link: Link, status: Group['status'], rule: Rule, strength: Strength, rivals = 0, conflict?: Group['conflict']): boolean {
    if (this.banned.size && this.banned.has(keyOf(link))) return false
    for (const i of link.a) this.a.free[i] = 0
    for (const j of link.b) this.b.free[j] = 0
    const order = (rows: number[]) => [...rows].sort((x, y) => x - y)
    const group: Group = { a: order(link.a), b: order(link.b), status, rule, difference: this.sum(this.a, link.a) - this.sum(this.b, link.b), strength, rivals }
    if (conflict) group.conflict = conflict
    this.groups.push(group)
    return true
  }

  /** Days between two entries, or null when one of them has no date. */
  apart(i: number, j: number): number | null {
    const x = this.a.entries[i].day
    const y = this.b.entries[j].day
    return x === null || y === null ? null : y - x
  }

  /** How telling a word is: high when few rows contain it. */
  rarity(word: string): number {
    return Math.log((this.a.size + this.b.size) / (this.a.uses(word) + this.b.uses(word) || 1))
  }

  /** How telling a code is. */
  codeRarity(code: string): number {
    return Math.log((this.a.size + this.b.size) / ((this.a.byCode.get(code)?.length ?? 0) + (this.b.byCode.get(code)?.length ?? 0) || 1))
  }

  /** How much more likely the two descriptions are for one payment than for two unrelated ones. */
  likeness(i: number, j: number): number {
    const x = this.a.words[i]
    const y = this.b.words[j]
    let weight = 0
    for (const c of this.a.codes[i]) if (this.b.codes[j].includes(c)) weight += Math.max(0, this.codeRarity(c))
    if (!x.length || !y.length) return Math.exp(Math.min(weight, 7))
    for (const w of x) {
      let best = 0
      let which = ''
      for (const v of y) {
        const same = sameWord(w, v)
        if (same > best) [best, which] = [same, v]
        if (same === 1) break
      }
      if (best) weight += best * Math.max(0, Math.min(this.rarity(w), this.rarity(which)) - 0.7)
    }
    if (weight) return Math.exp(Math.min(weight, 7))
    return this.strange(i, j) ? this.strangers : 0.6
  }

  /** Both descriptions name somebody that the other file knows as well, but not the same one. */
  strange(i: number, j: number): boolean {
    const known = (list: string[], other: Side) => list.some((w) => other.uses(w) > 0 && this.rarity(w) > 2.2)
    return known(this.a.words[i], this.b) && known(this.b.words[j], this.a)
  }

  /** What speaks against a pair, although the amounts agree. */
  conflict(i: number, j: number): Group['conflict'] {
    if (this.otherDocument(i, j)) return 'document'
    // Some pairs of files never use the same names. Then different names mean nothing.
    return this.strangers < 0.25 && this.strange(i, j) && this.likeness(i, j) < 1 ? 'party' : undefined
  }

  /** True when one entry names a document that the other file books on a different row. */
  private otherDocument(i: number, j: number): boolean {
    const mine = this.a.codes[i]
    const theirs = this.b.codes[j]
    if (mine.some((c) => theirs.includes(c))) return false
    return mine.some((c) => this.b.byCode.has(c)) || theirs.some((c) => this.a.byCode.has(c)) ||
      sameSeries(this.a.entries[i].reference, this.b.entries[j].reference)
  }

  /** Two rows that nobody could tell apart. */
  twins(side: Side, i: number, j: number): boolean {
    const [x, y] = [side.entries[i], side.entries[j]]
    return x.amount === y.amount && x.day === y.day && x.currency === y.currency && fold(x.text) === fold(y.text) && fold(x.reference) === fold(y.reference)
  }
}

/** "INV-1001" and "INV-1002" come from one series, so they cannot be the same document. */
function sameSeries(x: string, y: string): boolean {
  const shape = (s: string) => fold(s).trim().replace(/\d/g, '9')
  return /^\P{L}*\p{L}.*\d{2}/u.test(x) && shape(x) === shape(y) && fold(x) !== fold(y)
}
