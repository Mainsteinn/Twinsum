import { useEffect, useMemo, useState } from 'preact/hooks'
import { count } from '../core/show'
import { link } from '../match/decide'
import { explainOpen, period } from '../match/explain'
import type { Open } from '../match/types'
import { More, useMore } from './Groups'
import { EntryRow, money } from './parts'
import type { ListProps } from './Result'

/** What is left on each side. Rows picked on both sides can be linked by hand. */
export function Unmatched(props: ListProps) {
  const { comparison: c, result, names, decide } = props
  const [picked, setPicked] = useState<{ a: Set<number>; b: Set<number> }>({ a: new Set(), b: new Set() })
  // Undo and new rules can move picked rows elsewhere.
  useEffect(() => {
    const keep = (rows: Set<number>, open: Open[]) => new Set(open.map((o) => o.index).filter((i) => rows.has(i)))
    setPicked((p) => ({ a: keep(p.a, result.onlyA), b: keep(p.b, result.onlyB) }))
  }, [result])
  const toggle = (side: 'a' | 'b', i: number) => setPicked((p) => {
    const next = new Set(p[side])
    if (!next.delete(i)) next.add(i)
    return { ...p, [side]: next }
  })
  const rows = { a: [...picked.a], b: [...picked.b] }
  const any = rows.a.length + rows.b.length
  const group = any ? link(c.a, c.b, rows) : null
  const sum = (side: 'a' | 'b') => money(rows[side].reduce((s, i) => s + c[side][i].amount, 0), c.scale)
  if (!result.onlyA.length && !result.onlyB.length) return <p class="done">Every row has a partner.</p>
  return (
    <>
      <div class="halves">
        <Half {...props} side="a" open={result.onlyA} picked={picked.a} toggle={toggle} />
        <Half {...props} side="b" open={result.onlyB} picked={picked.b} toggle={toggle} />
      </div>
      {any > 0 && (
        <div class="link" role="region" aria-label="Picked rows">
          <p><span class="a"><bdi>{names[0]}</bdi> {count(rows.a.length, 'row')} <b>{sum('a')}</b></span> <span class="b"><bdi>{names[1]}</bdi> {count(rows.b.length, 'row')} <b>{sum('b')}</b></span></p>
          <p>{group ? <>Difference <b>{money(group.difference, c.scale)}</b></> : 'These rows are in different currencies.'}</p>
          <p class="do">
            <button class="main" disabled={!group || any < 2} onClick={() => group && decide([{ kind: 'link', group }])}>Link {count(any, 'row')}</button>
            <button onClick={() => setPicked({ a: new Set(), b: new Set() })}>Clear</button>
          </p>
        </div>
      )}
    </>
  )
}

function Half({ side, open, picked, toggle, comparison: c, names, finds, byAmount }: ListProps & {
  side: 'a' | 'b'; open: Open[]; picked: Set<number>; toggle: (side: 'a' | 'b', i: number) => void
}) {
  const own = c[side]
  const reach = useMemo(() => period(side === 'a' ? c.b : c.a), [c, side])
  const list = useMemo(() => open
    .filter((o) => finds(side, o.index))
    .sort((x, y) => (byAmount ? Math.abs(own[y.index].amount) - Math.abs(own[x.index].amount) : (own[x.index].day ?? 1e9) - (own[y.index].day ?? 1e9)) || x.index - y.index),
  [open, finds, byAmount, own])
  const [shown, left, more] = useMore(list)
  return (
    <section class={side}>
      <h2>Only in <bdi>{names[side === 'a' ? 0 : 1]}</bdi></h2>
      {open.length ? (
        <ul class="open">
          {shown.map((o) => (
            <li key={o.index} class={picked.has(o.index) ? 'picked' : ''}>
              <label>
                <input type="checkbox" checked={picked.has(o.index)} onChange={() => toggle(side, o.index)} />
                <EntryRow entry={own[o.index]} side={side} scale={c.scale}><span class="reason">{explainOpen(o, own, reach)}</span></EntryRow>
              </label>
            </li>
          ))}
        </ul>
      ) : <p class="quiet">Nothing. Every row has a partner.</p>}
      <More left={left} more={more} />
    </section>
  )
}
