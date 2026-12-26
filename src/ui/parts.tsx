import type { ComponentChildren } from 'preact'
import { showAmount as money, showDay } from '../core/show'
import type { Entry, Finding, Level } from '../core/types'

/** Two sheets in two inks. Where they overlap, they agree. */
export const Logo = () => (
  <svg class="logo" viewBox="0 0 64 64" aria-hidden="true">
    <path class="ink-a" d="M4 6h40v40H4z" /><path class="ink-b" d="M20 18h40v40H20z" /><path class="ink-both" d="M20 18h24v28H20z" />
    <path class="ink-paper" d="M25 26h14v4H25zm0 8h14v4H25z" />
  </svg>
)

export { money }

/** How many currencies are in view at once. The one with the most rows comes first. */
export const SHOWN = 3

/** One row of a file. The amount of the first file stands right and that of the second left, so that they face each other. */
export function EntryRow({ entry, side, scale, children }: { entry: Entry; side: 'a' | 'b'; scale: number; children?: ComponentChildren }) {
  return (
    <div class={`entry ${side}`}>
      <span class="day">{entry.day === null ? 'No date' : showDay(entry.day)}</span>
      <span class="what">
        <bdi>{entry.text || entry.reference || 'No description'}</bdi>
        <small>{entry.reference && entry.text ? <><bdi>{entry.reference}</bdi>, </> : ''}row {entry.row}</small>
        {children}
      </span>
      <span class="amount">{money(entry.amount, scale)}</span>
    </div>
  )
}

const LEVELS: Record<Level, [string, string]> = {
  error: ['Problem', 'M8 1 15 15H1zM7.2 6v4.6h1.6V6zm0 5.8v1.6h1.6v-1.6z'],
  warning: ['Look at it', 'M8 1a7 7 0 1 1 0 14A7 7 0 0 1 8 1zM7.2 4v5.2h1.6V4zm0 6.4V12h1.6v-1.6z'],
  note: ['Note', 'M2 7h12v2H2z'],
  good: ['Good', 'M6.2 13.4 1.4 8.6l1.7-1.7 3.1 3.1 6.7-6.7 1.7 1.7z'],
}

export function Findings({ list }: { list: Finding[] }) {
  if (!list.length) return <p class="quiet">Nothing stands out in this file.</p>
  return (
    <ul class="findings">
      {list.map((f) => (
        <li key={f.id + f.title} class={f.level}>
          <svg viewBox="0 0 16 16" role="img" aria-label={LEVELS[f.level][0]}><path fill-rule="evenodd" d={LEVELS[f.level][1]} /></svg>
          <div>
            <strong>{f.title}</strong>
            {f.detail && <p>{f.detail}</p>}
            {f.rows.length > 2 && <p class="rows">Rows {f.rows.slice(0, 12).join(', ')}{f.rows.length > 12 ? ` and ${f.rows.length - 12} more` : ''}</p>}
          </div>
        </li>
      ))}
    </ul>
  )
}
