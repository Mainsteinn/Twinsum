import type { Mapping, Role } from '../core/types'
import type { FileView } from '../session'
import { Dialog } from './Dialog'

const ROLES: [Role | 'text' | '', string][] = [
  ['', 'Not used'], ['date', 'Date'], ['amount', 'Amount'], ['debit', 'Money out'], ['credit', 'Money in'], ['direction', 'In or out'], ['reference', 'Reference'], ['text', 'Description'],
  ['currency', 'Currency'], ['balance', 'Balance'], ['valueDate', 'Value date'],
]
const ENCODINGS = [['', 'Found automatically'], ['utf-8', 'UTF-8'], ['windows-1252', 'Western Europe'], ['windows-1250', 'Central Europe'], ['windows-1251', 'Cyrillic'], ['windows-1253', 'Greek'], ['windows-1254', 'Turkish'], ['windows-1255', 'Hebrew'],
  ['windows-1256', 'Arabic'], ['windows-1257', 'Baltic'], ['windows-874', 'Thai'], ['shift_jis', 'Japanese'], ['gb18030', 'Chinese, simplified'], ['big5', 'Chinese, traditional'], ['euc-kr', 'Korean'], ['utf-16le', 'UTF-16']]

/** Shows the first rows of the file, with a choice above each column of what it holds. */
export function Columns({ file, close, adjust, reopen }: { file: FileView; close: () => void; adjust: (change: Partial<Mapping>) => void; reopen: (encoding: string) => void }) {
  const { mapping } = file
  const roleOf = (i: number): string => Object.entries(mapping.columns).find(([, at]) => at === i)?.[0] ?? (mapping.text.includes(i) ? 'text' : '')
  const set = (i: number, role: string) => {
    const columns = Object.fromEntries(Object.entries(mapping.columns).filter(([r, at]) => at !== i && r !== role)) as Mapping['columns']
    const text = mapping.text.filter((t) => t !== i)
    if (role === 'text') text.push(i)
    else if (role) columns[role as Role] = i
    // An amount column and a pair of columns for in and out exclude each other.
    if (role === 'amount') {
      delete columns.debit
      delete columns.credit
    }
    if (role === 'debit' || role === 'credit') {
      delete columns.amount
      delete columns.direction
    }
    adjust({ columns, text: text.sort((x, y) => x - y) })
  }
  const heading = file.preview.length && mapping.header >= 0 ? file.preview[Math.min(2, mapping.header)] : null
  return (
    <Dialog title={file.name} close={close} wide>
      <div class="fields">
        {file.sheets.length > 1 && (
          <label>Sheet
            <select value={mapping.sheet} onChange={(e) => adjust({ sheet: Number(e.currentTarget.value) })}>
              {file.sheets.map((s, i) => <option key={i} value={i}>{s.name}{s.hidden ? ' (hidden)' : ''}, {s.rows} rows</option>)}
            </select>
          </label>
        )}
        <label>Headings are in
          <select value={mapping.header} onChange={(e) => adjust({ header: Number(e.currentTarget.value) })}>
            <option value={-1}>No row</option>
            {file.firstLines.map((line, i) => <option key={i} value={i}>Row {line}</option>)}
          </select>
        </label>
        {file.format === 'csv' && (
          <label>Letters
            <select value={file.encoding} onChange={(e) => reopen(e.currentTarget.value)}>{ENCODINGS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
          </label>
        )}
        {mapping.dayOrder && (
          <label>03/04 means
            <select value={mapping.dayOrder} onChange={(e) => adjust({ dayOrder: e.currentTarget.value as 'dmy' | 'mdy' })}><option value="dmy">3 April</option><option value="mdy">4 March</option></select>
          </label>
        )}
        {mapping.decimal && (
          <label>Cents after
            <select value={mapping.decimal} onChange={(e) => adjust({ decimal: e.currentTarget.value as '.' | ',' })}><option value=".">a point</option><option value=",">a comma</option></select>
          </label>
        )}
      </div>
      <div class="scroll">
        <table>
          <thead>
            <tr><th>Row</th>{file.columns.map((c, i) => (
              <th key={i} class={roleOf(i) ? 'used' : ''}>
                <select aria-label={`Column ${c.heading || i + 1} holds`} value={roleOf(i)} onChange={(e) => set(i, e.currentTarget.value)}>
                  {ROLES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </select>
              </th>
            ))}</tr>
          </thead>
          <tbody>
            {file.preview.map((r) => (
              <tr key={r.line} class={r === heading ? 'heading' : ''}>
                <th>{r.line}</th>{file.columns.map((_, i) => <td key={i} class={roleOf(i) ? 'used' : ''}><bdi>{r.cells[i]}</bdi></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p class="quiet">{file.entries.toLocaleString('en')} rows with an amount. Every change applies at once.</p>
    </Dialog>
  )
}
