import { APP, VERSION } from './app'
import type { Prepared, SkipReason } from './core/prepare'
import { toSerial } from './core/dates'
import { count } from './core/show'
import type { Entry, Finding } from './core/types'
import { columnName, quoted, sheetNames, writeXlsx, type Style, type WriteCell, type WriteSheet } from './core/xlsx-write'
import type { Aligned } from './match/align'
import { explain, explainOpen, period } from './match/explain'
import { totals } from './match/totals'
import type { Group, Open, Result, Signs } from './match/types'
import type { Rules } from './setup'

/** The same colours as on screen: each file has its ink, and what agrees is printed in both. */
const INK = { a: '0078BF', b: 'C2410C', both: '003323', paleA: 'E3F1FA', paleB: 'FFEDE4', muted: '5B7469' }

export interface FileFacts {
  /** The name without its ending, as it appears in headings. */
  label: string
  name: string
  size: number
  hash: string
  format: string
  notes: string[]
  columns: string[]
  findings: Finding[]
}

export interface ReportInput {
  a: FileFacts
  b: FileFacts
  aligned: Aligned
  result: Result
  rules: Rules
  signs: Signs
  created: Date
}

const text = (value: string, style?: Style): WriteCell => ({ value, style: { wrap: true, ...style } })
const plain = (value: string | number, style?: Style): WriteCell => ({ value, style })
const head = (value: string, fill: string, align?: Style['align']): WriteCell => ({ value, style: { bold: true, color: 'FFFFFF', fill, wrap: true, align } })
const NONE = 'none'

const moneyFormat = (scale: number) => `#,##0.${'0'.repeat(Math.max(2, scale))}`

/** Cells that both kinds of list share: row, date, reference, description and amount of one entry. */
function entryCells(e: Entry | undefined, scale: number, above: Style): (WriteCell | null)[] {
  if (!e) return [null, null, null, null, null].map(() => (above.border ? { value: null, style: above } : null))
  return [
    plain(e.row, { ...above, format: '0', color: INK.muted }),
    e.day === null ? { value: null, style: above } : plain(toSerial(e.day), { ...above, format: 'yyyy-mm-dd', align: 'center' }),
    text(e.reference, above),
    text(e.text, above),
    plain(e.amount / 10 ** scale, { ...above, format: moneyFormat(scale) }),
  ]
}

export const RULE_NAMES: Record<Group['rule'], string> = {
  reference: 'Same reference', amount: 'Same amount and date', tolerance: 'Within tolerance', 'group-reference': 'Same reference, several rows', 'group-day': 'Whole days added up',
  'group-sum': 'Rows add up', late: 'Late or early', sign: 'Opposite sign', digits: 'Mistyped digits', shifted: 'Decimal mark misplaced', difference: 'Different amount', offset: 'Cancels out', manual: 'Linked by hand',
}

export function buildReport(input: ReportInput): Uint8Array {
  const { a, b, aligned, result } = input
  const { scale } = aligned
  const [, matchedName, reviewName, onlyAName, onlyBName] = sheetNames(['Summary', 'Matched', 'To review', `Only in ${a.label}`, `Only in ${b.label}`])
  const matched = result.groups.filter((g) => g.status === 'matched')
  const review = result.groups.filter((g) => g.status === 'review')
  const groups = (list: Group[], name: string) => groupSheet(list, name, input)
  return writeXlsx([
    summary(input, { matched: matchedName, review: reviewName, onlyA: onlyAName, onlyB: onlyBName }),
    groups(matched, matchedName),
    groups(review, reviewName),
    openSheet(onlyAName, result.onlyA, aligned.a, aligned.b, scale, INK.a),
    openSheet(onlyBName, result.onlyB, aligned.b, aligned.a, scale, INK.b),
    checksSheet([[a, INK.a], [b, INK.b]]),
    settingsSheet(input),
  ])
}

function groupSheet(list: Group[], name: string, { a, b, aligned }: ReportInput): WriteSheet {
  const { scale } = aligned
  const side = (f: FileFacts, fill: string) => [head('Row', fill), head('Date', fill, 'center'), head('Reference', fill), head(f.label, fill), head('Amount', fill, 'right')]
  const rows: (WriteCell | null)[][] = [[
    head('Group', INK.both), ...side(a, INK.a), ...side(b, INK.b),
    head('Currency', INK.both, 'center'), head('Difference', INK.both, 'right'), head('How', INK.both), head('Why', INK.both),
  ]]
  list.forEach((g, n) => {
    const height = Math.max(g.a.length, g.b.length)
    const currency = (g.a.length ? aligned.a[g.a[0]] : aligned.b[g.b[0]]).currency || NONE
    for (let k = 0; k < height; k++) {
      const above: Style = k ? {} : { border: 'above' }
      rows.push([
        plain(n + 1, { ...above, color: INK.muted }),
        ...entryCells(aligned.a[g.a[k]], scale, above),
        ...entryCells(aligned.b[g.b[k]], scale, above),
        plain(currency, { ...above, align: 'center' }),
        ...(k ? [null, null, null] : [
          plain(g.difference / 10 ** scale, { ...above, format: moneyFormat(scale) }),
          text(RULE_NAMES[g.rule], above),
          text(explain(g, aligned.a, aligned.b, scale).join('. '), above),
        ]),
      ])
    }
  })
  return { name, widths: [7, 7, 12, 16, 38, 14, 7, 12, 16, 38, 14, 10, 13, 22, 52], rows, freeze: 1, filter: 0 }
}

function openSheet(name: string, open: Open[], own: Entry[], other: Entry[], scale: number, fill: string): WriteSheet {
  const reach = period(other)
  const rows: (WriteCell | null)[][] = [[head('Row', fill), head('Date', fill, 'center'), head('Reference', fill), head('Description', fill), head('Amount', fill, 'right'), head('Currency', fill, 'center'), head('Likely reason', fill)]]
  for (const o of open) {
    rows.push([...entryCells(own[o.index], scale, {}), plain(own[o.index].currency || NONE, { align: 'center' }), text(explainOpen(o, own, reach))])
  }
  return { name, widths: [7, 12, 18, 52, 14, 10, 60], rows, freeze: 1, filter: 0 }
}

function checksSheet(files: [FileFacts, string][]): WriteSheet {
  const rows: (WriteCell | null)[][] = [[head('File', INK.both), head('Kind', INK.both), head('Finding', INK.both), head('Details', INK.both), head('Rows', INK.both)]]
  for (const [f, color] of files) for (const x of f.findings) rows.push(findingCells(x, text(f.label, { color, bold: true })))
  return { name: 'Checks', widths: [26, 11, 44, 80, 40], rows, freeze: 1, filter: 0 }
}

const findingCells = (x: Finding, first: WriteCell): WriteCell[] => [
  first, text({ error: 'Problem', warning: 'Look at it', note: 'Note', good: 'Good' }[x.level]), text(x.title, { bold: true }), text(x.detail), text(someRows(x.rows)),
]

const someRows = (rows: number[]) => (rows.length > 60 ? `${rows.slice(0, 60).join(', ')} and ${rows.length - 60} more` : rows.join(', '))

/** The bridge between the two totals, written as formulas over the other sheets so that anybody can check it. */
function summary({ a, b, aligned, result, created }: ReportInput, names: { matched: string; review: string; onlyA: string; onlyB: string }): WriteSheet {
  const { scale } = aligned
  const rows: (WriteCell | null)[][] = [
    [plain('Reconciliation', { bold: true, size: 20, color: INK.both })],
    [plain(`${a.label} and ${b.label}`, { size: 12, color: INK.muted })],
    [plain(`Made with ${APP} on ${created.toISOString().slice(0, 16).replace('T', ' ')} UTC`, { color: INK.muted })],
    [],
  ]
  const money = moneyFormat(scale)
  const sum = (sheet: string, column: number, currencyColumn: number, at: number) =>
    `SUMIFS(${quoted(sheet)}!$${columnName(column)}:$${columnName(column)},${quoted(sheet)}!$${columnName(currencyColumn)}:$${columnName(currencyColumn)},$B$${at})`
  // Positions in the group sheets: amounts of the two files, the currency and the difference.
  const [ofA, ofB, currency, difference] = [5, 10, 11, 12]
  for (const t of totals(aligned.a, aligned.b, result)) {
    rows.push([plain('Currency', { bold: true, color: 'FFFFFF', fill: INK.both }), plain(t.currency || NONE, { bold: true, color: 'FFFFFF', fill: INK.both }), head('Rows', INK.both, 'right')])
    const at = rows.length
    const line = (label: string, value: number, formula: string, n: number | null, style: Style = {}) =>
      rows.push([plain(label, style), { value: value / 10 ** scale, formula, style: { ...style, format: money } }, { value: n, style: { ...style, format: '#,##0' } }])
    const whole = (column: number, open: string) => [sum(names.matched, column, currency, at), sum(names.review, column, currency, at), sum(open, 4, 5, at)].join('+')
    line(`Total of ${a.label}`, t.a, whole(ofA, names.onlyA), t.countA, { bold: true, color: INK.a })
    const first = rows.length
    line(`Less: only in ${a.label}`, -t.onlyA, `-${sum(names.onlyA, 4, 5, at)}`, t.countOnlyA)
    line(`Plus: only in ${b.label}`, t.onlyB, sum(names.onlyB, 4, 5, at), t.countOnlyB)
    line('Less: differences in matched groups', -t.matched, `-${sum(names.matched, difference, currency, at)}`, null)
    line('Less: differences still to review', -t.review, `-${sum(names.review, difference, currency, at)}`, null)
    const last = rows.length
    line('Comes to', t.b, `SUM(B${first}:B${last})`, null, { bold: true, border: 'total' })
    const comes = rows.length
    line(`Total of ${b.label}`, t.b, whole(ofB, names.onlyB), t.countB, { bold: true, color: INK.b })
    rows.push([plain('Adds up'), { value: 'Yes', formula: `IF(ROUND(B${comes}-B${comes + 1},${scale})=0,"Yes","No")`, style: { bold: true, align: 'right' } }], [])
  }
  return { name: 'Summary', widths: [46, 20, 12], rows }
}

function settingsSheet({ a, b, result, rules, signs, created }: ReportInput): WriteSheet {
  const rows: (WriteCell | null)[][] = [[head('Setting', INK.both), head('Value', INK.both)]]
  const line = (label: string, value: string) => rows.push([text(label), text(value)])
  line('Program', `${APP} ${VERSION}`)
  line('Created', `${created.toISOString().slice(0, 19).replace('T', ' ')} UTC`)
  line('Days apart at most', String(rules.days))
  line('Accepted difference', `${rules.tolerance}${rules.percent ? ` or ${rules.percent} %` : ''}`)
  line('Look for rows that add up', rules.sums ? 'Yes' : 'No')
  line('Signs', { same: 'The same in both files', reversed: `Reversed in ${b.label}`, ignore: 'Ignored' }[signs])
  const byHand = result.groups.filter((g) => g.confirmed)
  line('Decided by hand', `${count(byHand.length, 'group')} accepted or linked, ${count([...result.onlyA, ...result.onlyB].filter((o) => o.kind === 'undone').length, 'row')} taken apart`)
  for (const [f, color] of [[a, INK.a], [b, INK.b]] as const) {
    rows.push([], [text(f.name, { bold: true, color })])
    line('Size', `${f.size.toLocaleString('en')} bytes`)
    if (f.hash) line('SHA-256', f.hash)
    line('Read as', [f.format, ...f.notes].join('. '))
    line('Columns', f.columns.join('\n'))
  }
  return { name: 'Settings', widths: [28, 100], rows, freeze: 1 }
}

const LEFT_OUT: Record<SkipReason, string> = { heading: 'Heading', total: 'Total', balance: 'Opening or closing balance', void: 'Declined, failed or cancelled', 'no-amount': 'No amount', zero: 'Amount of zero', unreadable: 'Amount could not be read' }

/** One file in a clean form: real dates, plain numbers, one row per entry. */
export function buildClean(f: FileFacts, p: Prepared): Uint8Array {
  const fill = INK.both
  const rows: (WriteCell | null)[][] = [[head('Row', fill), head('Date', fill, 'center'), head('Reference', fill), head('Description', fill), head('Amount', fill, 'right'), head('Currency', fill, 'center')]]
  for (const e of p.entries) rows.push([...entryCells(e, p.scale, {}), plain(e.currency, { align: 'center' })])
  const left: (WriteCell | null)[][] = [[head('Reason', fill), head('Rows', fill)]]
  for (const [reason, list] of Object.entries(p.skipped)) if (list.length) left.push([text(LEFT_OUT[reason as SkipReason]), text(someRows(list))])
  const checks: (WriteCell | null)[][] = [[head('Kind', fill), head('Finding', fill), head('Details', fill), head('Rows', fill)]]
  for (const x of f.findings) checks.push(findingCells(x, plain('')).slice(1))
  return writeXlsx([
    { name: 'Entries', widths: [7, 12, 20, 64, 15, 10], rows, freeze: 1, filter: 0 },
    { name: 'Checks', widths: [11, 44, 80, 40], rows: checks, freeze: 1 },
    { name: 'Left out', widths: [30, 100], rows: left, freeze: 1 },
  ])
}
