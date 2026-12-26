import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { count } from '../core/show'
import { fold } from '../core/text'
import type { Entry } from '../core/types'
import type { Decision, Result as Matches } from '../match/types'
import { totals, type Totals } from '../match/totals'
import type { Comparison, FileView } from '../session'
import type { Rules } from '../setup'
import { Matched, Review } from './Groups'
import { Findings, money, SHOWN } from './parts'
import { RulesDialog } from './RulesDialog'
import { Unmatched } from './Unmatched'

export interface ListProps {
  comparison: Comparison
  result: Matches
  names: [string, string]
  /** Whether a row contains what the person searches for. */
  finds: (side: 'a' | 'b', index: number) => boolean
  byAmount: boolean
  decide: (d: Decision[]) => void
}

type Tab = 'review' | 'unmatched' | 'matched' | 'checks'

export function Result({ comparison, result, files, rules, busy, steps, setSteps, compare }: {
  comparison: Comparison; result: Matches; files: [FileView, FileView]; rules: Rules; busy: boolean
  steps: Decision[][]; setSteps: (change: (s: Decision[][]) => Decision[][]) => void; compare: (rules: Rules) => void
}) {
  const { a, b, scale, names } = comparison
  const sums = useMemo(() => totals(a, b, result), [a, b, result])
  const matched = useMemo(() => result.groups.filter((g) => g.status === 'matched'), [result])
  const review = useMemo(() => result.groups.filter((g) => g.status === 'review'), [result])
  const open = result.onlyA.length + result.onlyB.length
  const [tab, setTab] = useState<Tab>(review.length ? 'review' : open ? 'unmatched' : 'matched')
  const [search, setSearch] = useState('')
  const [searching, setSearching] = useState(false)
  const [byAmount, setByAmount] = useState(false)
  const [editing, setEditing] = useState(false)
  // The button that led here is gone, so keyboards and screen readers start at the top.
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [])

  /** What can be searched in each row, prepared once the search field is in use. */
  const index = useMemo(() => {
    const line = (e: Entry) => `${fold(`${e.text} ${e.reference}`)} ${money(e.amount, scale)} ${e.amount / 10 ** scale}`
    return searching ? { a: a.map(line), b: b.map(line) } : null
  }, [a, b, scale, searching])
  const finds = useMemo(() => {
    const wanted = fold(search.trim()).replace(/^-/, '\u2212')
    return (side: 'a' | 'b', i: number) => !wanted || !index || index[side][i].includes(wanted)
  }, [index, search])

  const undo = () => setSteps((s) => s.slice(0, -1))
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const redo = e.shiftKey && (e.ctrlKey || e.metaKey)
      if (e.key.toLowerCase() !== 'z' || e.altKey || redo || (e.target as HTMLElement).closest('input, select, dialog')) return
      e.preventDefault()
      undo()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])

  const list = { comparison, result, names, finds, byAmount, decide: (d: Decision[]) => setSteps((s) => [...s, d]) }
  const issues = files.flatMap((f) => f.findings).filter((f) => f.level === 'error' || f.level === 'warning').length
  const last = steps[steps.length - 1]
  const proof = (t: Totals) => <Proof key={t.currency} t={t} scale={scale} names={names} />
  const TABS: [Tab, string, number][] = [['review', 'To review', review.length], ['unmatched', 'Unmatched', open], ['matched', 'Matched', matched.length], ['checks', issues ? (issues === 1 ? 'Warning' : 'Warnings') : 'Checks', issues]]
  return (
    <main class="result" aria-busy={busy}>
      <h1 class="hidden" tabIndex={-1} ref={title}>Result</h1>
      {sums.slice(0, SHOWN).map(proof)}
      {sums.length > SHOWN && <details class="others"><summary>{count(sums.length - SHOWN, 'more currency', 'more currencies')}</summary>{sums.slice(SHOWN).map(proof)}</details>}
      {comparison.signs !== 'same' && (
        <p class="signs">
          {comparison.signs === 'reversed' ? `${names[1]} counts money the other way round, so its signs were turned to compare.` : 'One file has no minus signs, so signs were ignored.'}
        </p>
      )}
      <Bar sums={sums} names={names} />
      <div class="tabs" role="tablist" aria-label="Rows" onKeyDown={(e) => {
        const at = TABS.findIndex(([id]) => id === tab)
        const to = e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : -1
        if (to < 0 || to >= TABS.length) return
        setTab(TABS[to][0])
        document.getElementById(`tab-${TABS[to][0]}`)?.focus()
      }}>
        {TABS.map(([id, label, n]) => (
          <button key={id} id={`tab-${id}`} role="tab" class={id} aria-selected={tab === id} aria-controls="panel" tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}>
            {id !== 'checks' && <span class={`key ${id}`} />}{(n > 0 || id !== 'checks') && <b>{n.toLocaleString('en')}</b>} {label}
          </button>
        ))}
      </div>
      {tab !== 'checks' && (
        <div class="tools">
          <input type="search" placeholder="Search text or amount" aria-label="Search text or amount" value={search}
            onFocus={() => setSearching(true)} onInput={(e) => setSearch(e.currentTarget.value)} />
          <select aria-label="Order" value={String(byAmount)} onChange={(e) => setByAmount(e.currentTarget.value === 'true')}>
            <option value="false">{tab === 'review' ? 'Likeliest first' : 'By date'}</option><option value="true">Largest amount first</option>
          </select>
          <button onClick={() => setEditing(true)} disabled={busy}>{busy ? 'Comparing' : 'Matching rules'}</button>
        </div>
      )}
      <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 'review' && <Review {...list} groups={review} />}
        {tab === 'unmatched' && <Unmatched {...list} />}
        {tab === 'matched' && <Matched {...list} groups={matched} />}
        {tab === 'checks' && <div class="halves">{files.map((f, i) => <section key={i} class={i ? 'b' : 'a'}><h2><bdi>{f.name}</bdi></h2><Findings list={f.findings} /></section>)}</div>}
      </div>
      <div class="toast" role="status">{last && <><span>{said(last)}</span><button onClick={undo}>Undo</button></>}</div>
      {editing && <RulesDialog rules={rules} signs={comparison.signs} names={names} close={() => setEditing(false)} apply={compare} />}
    </main>
  )
}

const said = (step: Decision[]): string => {
  const [{ kind, group }] = step
  const rows = count(group.a.length + group.b.length, 'row')
  return kind === 'accept' ? `${count(step.length, 'match', 'matches')} accepted` : kind === 'link' ? `${rows} linked` : `${rows} taken apart`
}

/** The bridge between the two totals as one sum. It closes to the cent, or the program is wrong. */
function Proof({ t, scale, names }: { t: Totals; scale: number; names: [string, string] }) {
  const steps: [number, string, string][] = ([
    [-t.onlyA, `only in ${names[0]}`, 'a'],
    [t.onlyB, `only in ${names[1]}`, 'b'],
    [-t.matched, 'differences in matches', 'both'],
    [-t.review, 'differences to review', 'half'],
  ] as [number, string, string][]).filter(([v, , ink]) => v || ink === 'a' || ink === 'b')
  const exact = t.a - t.onlyA + t.onlyB - t.matched - t.review === t.b
  return (
    <section class="proof" aria-label={`Proof${t.currency ? ` in ${t.currency}` : ''}`}>
      <div class="term a"><b>{money(t.a, scale)}</b><span><bdi>{names[0]}</bdi></span></div>
      {steps.map(([v, label, ink]) => (
        <div key={ink} class={`term ${ink}`}><i>{v < 0 ? '\u2212' : '+'}</i><b>{money(Math.abs(v), scale)}</b><span>{label}</span></div>
      ))}
      <div class="term b end"><i>{exact ? '=' : '\u2260'}</i><b>{money(t.b, scale)}</b><span><bdi>{names[1]}</bdi>{t.currency && `, ${t.currency}`}</span></div>
    </section>
  )
}

/** The two files as two sheets laid over each other: what they share is printed in both inks. The tabs below are its key. */
function Bar({ sums, names }: { sums: Totals[]; names: [string, string] }) {
  const add = (f: (t: Totals) => number) => sums.reduce((n, t) => n + f(t), 0)
  const all = add((t) => t.countA + t.countB)
  const parts = ([
    ['a', add((t) => t.countOnlyA), `only in ${names[0]}`],
    ['both', add((t) => t.matchedA + t.matchedB), 'matched'],
    ['half', add((t) => t.reviewA + t.reviewB), 'to review'],
    ['b', add((t) => t.countOnlyB), `only in ${names[1]}`],
  ] as const).flatMap(([ink, n, label]) => (n ? [{ ink, n, label: `${count(n, 'row')} ${label}, ${share(n, all)}` }] : []))
  return (
    <div class="bar" role="img" aria-label={parts.map((p) => p.label).join('; ')}>
      {parts.map((p) => <span key={p.ink} class={p.ink} style={{ flexGrow: p.n }} title={p.label} />)}
    </div>
  )
}

/** Rounded so that "100%" really means all of them. */
const share = (n: number, all: number): string => (n < all && n / all > 0.99 ? 'over 99%' : n / all < 0.01 ? 'under 1%' : `${Math.round((n / all) * 100)}%`)
