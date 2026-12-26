import { count, showAmount, showSpan } from '../core/show'
import { codes, fold, sameWord, words } from '../core/text'
import type { Entry } from '../core/types'
import type { Group, Open } from './types'

/** The reasons for a group in plain words, the most important first. A person should be able to check each one. */
export function explain(g: Group, a: readonly Entry[], b: readonly Entry[], scale: number): string[] {
  const x = g.a.map((i) => a[i])
  const y = g.b.map((j) => b[j])
  const out: string[] = []
  const money = (v: number) => showAmount(v, scale)
  const difference = Math.abs(g.difference)
  const one = x.length === 1 && y.length === 1

  if (g.rule === 'offset') return ['An entry and its reversal in the same file cancel out']
  if (g.rule === 'manual') out.push('Linked by you')
  const named = sharedCodes(x, y)
  const several = x.length > 1 ? x : y
  switch (g.rule) {
    case 'group-day':
      out.push(`All ${several.length} rows of ${span(several)} that were still open add up to this amount`)
      break
    case 'group-sum':
      out.push(`These ${count(several.length, 'row')} add up to exactly this amount`)
      out.push(g.rivals ? `${count(g.rivals, 'other combination does', 'other combinations do')} too` : 'No other combination nearby does')
      break
    case 'group-reference':
      out.push(difference ? `The rows share codes and differ by ${money(difference)}` : 'The rows share codes and add up to the same amount')
      break
    case 'sign':
      out.push('The same amount with the opposite sign')
      break
    case 'digits':
      out.push(sorted(x[0].amount) === sorted(y[0].amount) ? 'Two digits look swapped' : 'One digit looks mistyped')
      break
    case 'shifted':
      out.push('The decimal mark looks misplaced')
      break
    case 'late':
      out.push('The same amount, but the dates are far apart')
      break
    case 'tolerance':
      out.push(`${money(difference)} apart, which is within your tolerance`)
      break
    default:
      out.push(difference ? `The amounts differ by ${money(difference)}` : one ? 'The same amount' : 'The rows add up to the same amount')
  }
  if (named.length) out.push(`Both name ${named.slice(0, 3).join(', ')}${named.length > 3 ? ` and ${named.length - 3} more` : ''}`)
  if (one && x[0].day !== null && y[0].day !== null) {
    const apart = Math.abs(x[0].day - y[0].day)
    out.push(apart ? `${count(apart, 'day')} apart` : 'The same day')
  }
  if (!named.length) {
    const common = sharedWords(x, y)
    if (common.length) out.push(`Both mention ${common.join(' ')}`)
    else if (one && g.rule !== 'manual') out.push('The descriptions share no words')
  }
  if (g.conflict === 'document') out.push('But they name different documents')
  if (g.conflict === 'party') out.push('But they seem to name different parties')
  if (g.rivals && g.rule !== 'group-sum') out.push(`${count(g.rivals, 'other row')} would fit about as well`)
  if (g.confirmed && g.rule !== 'manual') out.push('Accepted by you')
  return out
}

const sorted = (n: number) => [...String(Math.abs(n))].sort().join('')

function span(rows: Entry[]): string {
  const days = rows.map((e) => e.day!)
  return showSpan(Math.min(...days), Math.max(...days))
}

/** The document numbers that both sides mention, written the way the files write them. */
function sharedCodes(x: Entry[], y: Entry[]): string[] {
  const of = (list: Entry[]) => list.flatMap((e) => codes(e.reference, e.text, e.day))
  const mine = new Set(of(x))
  const common = new Set(of(y).filter((c) => mine.has(c)))
  if (!common.size) return []
  const out: string[] = []
  const parts = [...x, ...y].flatMap((e) => [e.reference, ...e.text.split(/[\s,;]+/)]).filter((w) => /\d/.test(w)).sort((p, q) => q.length - p.length)
  for (const part of parts) {
    const own = codes(part, '').filter((c) => common.has(c))
    if (!own.length) continue
    out.push(part)
    own.forEach((c) => common.delete(c))
  }
  return out.sort((p, q) => p.localeCompare(q, 'en', { numeric: true }))
}

function sharedWords(x: Entry[], y: Entry[]): string[] {
  const theirs = [...new Set(y.flatMap((e) => words(e.text)))]
  const mine = [...new Set(x.flatMap((e) => e.text.split(/[^\p{L}\p{N}]+/u)))].filter((w) => w.length > 2 && !/^\d+$/.test(w))
  return mine.filter((w) => theirs.some((t) => sameWord(fold(w), t) > 0)).slice(0, 4)
}

/** The first and last day of a file, or null when it has no dates. */
export function period(list: readonly Entry[]): [number, number] | null {
  let first = Infinity
  let last = -Infinity
  for (const { day } of list) {
    if (day === null) continue
    if (day < first) first = day
    if (day > last) last = day
  }
  return first <= last ? [first, last] : null
}

/** Why a row has no partner, and what to do about it. */
export function explainOpen(o: Open, own: readonly Entry[], other: [number, number] | null): string {
  switch (o.kind) {
    case 'copy':
      return `Repeats row ${own[o.twin!].row}, which has a partner. It may be entered twice.`
    case 'outside':
      return other ? `Outside the dates of the other file, ${showSpan(...other)}.` : 'Nothing in the other file fits.'
    case 'timing':
      return 'Close to where the other file starts or ends, so it may be in the next one.'
    case 'charge':
      return 'Looks like a bank charge or interest that is not booked yet.'
    case 'undated':
      return 'Has no date, so only a reference could match it.'
    case 'undone':
      return 'You took this match apart.'
    default:
      return 'Nothing in the other file fits.'
  }
}
