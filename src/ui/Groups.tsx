import { useMemo, useState } from 'preact/hooks'
import { count } from '../core/show'
import { explain } from '../match/explain'
import { keyOf, type Group, type Rule } from '../match/types'
import { RULE_NAMES } from '../report'
import { EntryRow, money } from './parts'
import type { ListProps } from './Result'

const PAGE = 100

/** A list that grows on demand, so that a file with a hundred thousand rows opens as fast as a small one. */
export function useMore<T>(list: T[]): [T[], number, () => void] {
  const [shown, setShown] = useState(PAGE)
  return [list.slice(0, shown), Math.max(0, list.length - shown), () => setShown((n) => n + PAGE * 3)]
}

export const More = ({ left, more }: { left: number; more: () => void }) => (left ? <p class="more"><button onClick={more}>Show more</button> {left.toLocaleString('en')} left</p> : null)

const ORDER = { strong: 0, fair: 1, weak: 2 }
const LIKELY = { strong: 'Likely', fair: 'Possible', weak: 'Uncertain' }

function useSorted({ comparison: { a, b }, finds, byAmount }: ListProps, groups: Group[], byStrength: boolean, rule = ''): Group[] {
  return useMemo(() => {
    const size = (g: Group) => Math.max(0, ...g.a.map((i) => Math.abs(a[i].amount)), ...g.b.map((j) => Math.abs(b[j].amount)))
    const day = (g: Group) => (g.a.length ? a[g.a[0]] : b[g.b[0]]).day ?? 4e5
    // An entry and its reversal change no total, so they come last among their equals.
    const likely = (g: Group) => ORDER[g.strength] * 1e6 + (g.a.length && g.b.length ? 0 : 5e5) + day(g)
    return groups
      .filter((g) => (!rule || g.rule === rule) && (g.a.some((i) => finds('a', i)) || g.b.some((j) => finds('b', j))))
      .map((g) => ({ g, key: byAmount ? -size(g) : byStrength ? likely(g) : day(g) }))
      .sort((x, y) => x.key - y.key)
      .map((x) => x.g)
  }, [a, b, groups, finds, byAmount, rule])
}

export function Review(props: ListProps & { groups: Group[] }) {
  const { comparison: c, groups, decide } = props
  const list = useSorted(props, groups, true)
  const [shown, left, more] = useMore(list)
  const likely = groups.filter((g) => g.strength === 'strong')
  if (!groups.length) return <p class="done">Nothing is waiting for you here.</p>
  /** Moves on to the next group, so that a list can be worked through without the mouse. */
  const act = (g: Group, kind: 'accept' | 'undo', from: HTMLElement) => {
    const item = from.closest('li')!
    const next = (item.nextElementSibling ?? item.previousElementSibling) as HTMLElement | null
    decide([{ kind, group: g }])
    next?.focus()
  }
  return (
    <>
      <div class="hint">
        <p class="keys">Keys: <kbd>↑</kbd> <kbd>↓</kbd> move, <kbd>A</kbd> accept, <kbd>X</kbd> not a match, <kbd>Z</kbd> undo</p>
        {likely.length > 1 && <button onClick={() => decide(likely.map((group) => ({ kind: 'accept', group })))}>Accept all {likely.length} likely ones</button>}
      </div>
      <ul class="groups">
        {shown.map((g) => (
          <li key={keyOf(g)} tabIndex={0} class="review" onKeyDown={(e) => {
            if (e.target !== e.currentTarget && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
            const key = e.key.toLowerCase()
            const to = key === 'arrowdown' ? e.currentTarget.nextElementSibling : key === 'arrowup' ? e.currentTarget.previousElementSibling : null
            // A key held down must not decide the next groups too, and Ctrl+A must not accept anything.
            const once = !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey
            if (key === 'a' && once) act(g, 'accept', e.currentTarget)
            else if (key === 'x' && once) act(g, 'undo', e.currentTarget)
            else if (to) (to as HTMLElement).focus()
            else return
            e.preventDefault()
          }}>
            <Pair g={g} {...props} />
            <div class="verdict">
              <p><strong>{LIKELY[g.strength]}.</strong> {explain(g, c.a, c.b, c.scale).join('. ')}.</p>
              <p class="do">
                <button class="main" onClick={(e) => act(g, 'accept', e.currentTarget)}>Accept</button>
                <button onClick={(e) => act(g, 'undo', e.currentTarget)}>Not a match</button>
              </p>
            </div>
          </li>
        ))}
      </ul>
      {!shown.length && <p class="done">No match for this search.</p>}
      <More left={left} more={more} />
    </>
  )
}

export function Matched(props: ListProps & { groups: Group[] }) {
  const { groups } = props
  const [rule, setRule] = useState('')
  const rules = useMemo(() => [...groups.reduce((m, g) => m.set(g.rule, (m.get(g.rule) ?? 0) + 1), new Map<Rule, number>())].sort((x, y) => y[1] - x[1]), [groups])
  const [shown, left, more] = useMore(useSorted(props, groups, false, rule))
  if (!groups.length) return <p class="done">Nothing matched yet. Widen the matching rules, or check how the files were read.</p>
  return (
    <>
      {rules.length > 1 && (
        <p class="chips" role="group" aria-label="How they matched">
          <button aria-pressed={!rule} onClick={() => setRule('')}>All</button>
          {rules.map(([r, n]) => <button key={r} aria-pressed={rule === r} onClick={() => setRule(r)}>{RULE_NAMES[r]} <b>{n.toLocaleString('en')}</b></button>)}
        </p>
      )}
      <p class="hint">Press the sign between two rows to see why they match.</p>
      <ul class="groups zip">
        {shown.map((g) => <Match key={keyOf(g)} g={g} {...props} />)}
      </ul>
      {!shown.length && <p class="done">No match for this search.</p>}
      <More left={left} more={more} />
    </>
  )
}

function Match({ g, ...props }: ListProps & { g: Group }) {
  const { a, b, scale } = props.comparison
  const [open, setOpen] = useState(false)
  return (
    <li class="matched">
      <Pair g={g} {...props} open={open} toggle={() => setOpen(!open)} />
      {open && <div class="verdict"><p>{explain(g, a, b, scale).join('. ')}.</p><button onClick={() => props.decide([{ kind: 'undo', group: g }])}>Take apart</button></div>}
    </li>
  )
}

/** The rows of one group on both sides of the seam. */
function Pair({ g, comparison: c, names, open, toggle }: { g: Group; open?: boolean; toggle?: () => void } & Pick<ListProps, 'comparison' | 'names'>) {
  const side = (which: 'a' | 'b') => (
    <div class={`side ${which}`}>
      {g[which].map((i) => <EntryRow key={i} entry={c[which][i]} side={which} scale={c.scale} />)}
      {!g[which].length && <p class="none">No row in <bdi>{names[which === 'a' ? 0 : 1]}</bdi></p>}
      {g[which].length > 1 && <p class="sum">{count(g[which].length, 'row')} <span class="amount">{money(g[which].reduce((s, i) => s + c[which][i].amount, 0), c.scale)}</span></p>}
    </div>
  )
  const sign = g.difference ? <><i>≠</i><span>{money(g.difference, c.scale)}</span></> : <i>=</i>
  return (
    <div class="pair">
      {side('a')}
      {toggle
        ? <button class="seam" aria-expanded={open} aria-label="Why these match" onClick={toggle}>{sign}</button>
        : <div class="seam">{sign}</div>}
      {side('b')}
    </div>
  )
}
