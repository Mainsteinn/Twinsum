import { fold } from '../core/text'
import { push, type Side, type State } from './state'
import type { Open } from './types'

const CHARGE = /\b(fees?|charges?|commission|interest|service charge|maintenance|gebuhr(en)?|entgelt|zinsen|provision|spesen|frais|commissions?|interets?|agios|comision(es)?|intereses|commissioni|interessi|canone|bollo|tarifas?|juros|iof|kosten|rente|ucret(i)?|masraf(i)?|komisyon(u)?|faiz(i)?|bsmv|kkdf|oplata|prowizja|odsetki|avgift|ranta|renter?|gebyr|korko|palkkio|biaya|bunga|phi)\b|комисси|процент|手数料|利息|手续费|수수료|이자|رسوم|عمولة|עמלה|ריבית|ค่าธรรมเนียม/u

/** Finds the likeliest reason why a row has no partner. */
export function explainOpen(s: State): { onlyA: Open[]; onlyB: Open[] } {
  return { onlyA: explain(s, s.a, s.b), onlyB: explain(s, s.b, s.a) }
}

function explain(s: State, side: Side, other: Side): Open[] {
  const matched = new Map<string, number[]>()
  const key = (i: number) => `${side.entries[i].currency}|${side.entries[i].amount}`
  for (let i = 0; i < side.size; i++) if (!side.free[i]) push(matched, key(i), i)
  const days = other.entries.flatMap((e) => (e.day === null ? [] : [e.day]))
  const first = days.reduce((x, y) => Math.min(x, y), Infinity)
  const last = days.reduce((x, y) => Math.max(x, y), -Infinity)
  return side.open().map((index) => {
    const e = side.entries[index]
    const twin = matched.get(key(index))?.find((k) => repeats(side, index, k))
    if (twin !== undefined) return { index, kind: 'copy', twin }
    if (e.day === null) return { index, kind: days.length ? 'undated' : 'none' }
    if (e.day < first || e.day > last) return { index, kind: 'outside' }
    if (CHARGE.test(fold(e.text))) return { index, kind: 'charge' }
    if (e.day - first < s.settings.days || last - e.day < s.settings.days) return { index, kind: 'timing' }
    return { index, kind: 'none' }
  })
}

/** The same document again, or the same description on nearly the same day. */
function repeats(side: Side, i: number, k: number): boolean {
  const [x, y] = [side.entries[i], side.entries[k]]
  if (x.reference && fold(x.reference) === fold(y.reference)) return side.byCode.size === 0 || side.codes[i].every((c) => side.byCode.get(c)!.length <= 3)
  if (x.day === null || y.day === null || Math.abs(x.day - y.day) > 3) return false
  return !(x.reference && y.reference) && fold(x.text) === fold(y.text)
}
