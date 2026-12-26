import { asText, describeColumns, detect, finish, type Question } from './core/detect'
import { openFile } from './core/load'
import { prepare, type Prepared } from './core/prepare'
import { FileProblem } from './core/problem'
import { showDay } from './core/show'
import { isDay, type Cell, type Entry, type Finding, type Format, type Mapping, type Role, type Workbook } from './core/types'
import { match } from './match'
import { align, suggestSigns } from './match/align'
import { apply, standing } from './match/decide'
import { period } from './match/explain'
import type { Decision, Result, Signs } from './match/types'
import { buildClean, buildReport, type FileFacts } from './report'
import { applySaved, parseSetup, rememberFile, type Rules, type Setup } from './setup'

/** The first file, usually a bank statement, and the second, usually a ledger. */
export type Slot = 0 | 1

export interface FileView {
  name: string
  size: number
  format: Format
  encoding: string
  sheets: { name: string; rows: number; hidden: boolean }[]
  mapping: Mapping
  questions: Question[]
  columns: { heading: string; sample: string }[]
  preview: { line: number; cells: string[] }[]
  /** Source line numbers of the rows that could hold the headings. */
  firstLines: number[]
  findings: Finding[]
  entries: number
  left: number
  scale: number
  totals: { currency: string; sum: number; count: number }[]
  period: [number, number] | null
  /** True when a saved setup told how to read the file. */
  recalled: boolean
}

export interface Comparison {
  /** What the two files are called in the result and in the report. */
  names: [string, string]
  a: Entry[]
  b: Entry[]
  scale: number
  signs: Signs
  rules: Rules
  /** Before the decisions of the person, which are replayed on top. */
  base: Result
}

interface Loaded {
  name: string
  bytes: Uint8Array
  hash: string
  encoding: string
  book: Workbook
  mapping: Mapping
  questions: Question[]
  prepared: Prepared
  recalled: boolean
}

const FORMATS: Record<Format, string> = { xlsx: 'Excel workbook', csv: 'Text table', camt: 'Bank statement (CAMT)', mt940: 'Bank statement (MT940)', ofx: 'Bank statement (OFX)', html: 'Web table' }
const ROLE_NAMES: Record<Role, string> = { date: 'Date', valueDate: 'Value date', amount: 'Amount', debit: 'Money out', credit: 'Money in', direction: 'In or out', balance: 'Balance', currency: 'Currency', reference: 'Reference' }

/** Holds the two files and does all the work on them. It runs in a worker so that the page never freezes. */
export class Session {
  private readonly files: [Loaded | null, Loaded | null] = [null, null]
  private setup: Setup | null = null
  private last: Comparison | null = null

  async open(slot: Slot, name: string, bytes: Uint8Array, encoding = ''): Promise<FileView> {
    const book = openFile(bytes, encoding || undefined)
    if (!book.sheets.some((s) => s.rows.length)) throw new FileProblem('This file is empty.')
    const saved = this.setup?.files
    const recalled = saved && ((saved[slot] && applySaved(book, saved[slot])) || (saved[1 - slot] && applySaved(book, saved[1 - slot])))
    const { mapping, questions } = recalled || detect(book)
    const file: Loaded = { name, bytes, hash: await sha256(bytes), encoding, book, mapping, questions, prepared: prepare(book, mapping, today()), recalled: !!recalled }
    this.files[slot] = file
    this.last = null
    return this.view(file)
  }

  /** Reads the same bytes again with another text encoding. */
  reopen(slot: Slot, encoding: string): Promise<FileView> {
    const f = this.get(slot)
    return this.open(slot, f.name, f.bytes, encoding)
  }

  /** Applies a change to how a file is read. Another sheet or heading row starts the search for columns again. */
  adjust(slot: Slot, change: Partial<Mapping>): FileView {
    const f = this.get(slot)
    if (change.sheet !== undefined || change.header !== undefined) {
      Object.assign(f, detect(f.book, change.sheet ?? f.mapping.sheet, change.header))
    } else {
      const next = { ...f.mapping, ...change }
      // New columns may hold other formats, so the old answers no longer count.
      if (change.columns) Object.assign(next, { dayOrder: null, decimal: null, swapDays: null })
      Object.assign(f, finish(f.book.sheets[next.sheet], next))
    }
    f.prepared = prepare(f.book, f.mapping, today())
    f.recalled = false
    this.last = null
    return this.view(f)
  }

  remove(slot: Slot): void {
    this.files[slot] = null
    this.last = null
  }

  swap(): void {
    this.files.reverse()
    this.last = null
  }

  /** Takes a saved setup and reads the open files again with it. Null when the text is not a setup. */
  useSetup(text: string): { rules: Rules; views: (FileView | null)[] } | null {
    const setup = parseSetup(text)
    if (!setup) return null
    this.setup = setup
    const views = this.files.map((f, slot) => {
      if (!f) return null
      const recalled = setup.files[slot] && applySaved(f.book, setup.files[slot])
      if (recalled) {
        Object.assign(f, recalled, { recalled: true })
        f.prepared = prepare(f.book, f.mapping, today())
      }
      return this.view(f)
    })
    this.last = null
    return { rules: setup.rules, views }
  }

  saveSetup(rules: Rules): string {
    const files = this.files.flatMap((f) => (f ? [rememberFile(f.book, f.mapping)] : []))
    return JSON.stringify({ setup: 1, files, rules } satisfies Setup, null, 2)
  }

  compare(rules: Rules, decisions: readonly Decision[]): Comparison {
    const [a, b] = [this.get(0).prepared, this.get(1).prepared]
    const signs = rules.signs ?? suggestSigns(a, b)
    const both = align(a, b, signs)
    const { kept, banned } = standing(decisions)
    const settings = { days: rules.days, tolerance: Math.round(rules.tolerance * 10 ** both.scale), percent: rules.percent, groupSize: rules.sums ? 8 : 1 }
    this.last = { ...both, names: this.labels(), signs, rules, base: match(both.a, both.b, both.scale, settings, kept, banned) }
    return this.last
  }

  report(decisions: readonly Decision[]): Uint8Array {
    const c = this.last
    if (!c) throw new Error('Nothing has been compared yet')
    const [a, b] = c.names
    return buildReport({
      a: this.facts(this.get(0), a), b: this.facts(this.get(1), b), aligned: c, result: apply(c.base, decisions),
      rules: c.rules, signs: c.signs, created: new Date(),
    })
  }

  clean(slot: Slot): Uint8Array {
    const f = this.get(slot)
    return buildClean(this.facts(f, this.labels()[slot]), f.prepared)
  }

  private get(slot: Slot): Loaded {
    const f = this.files[slot]
    if (!f) throw new Error(`No file in place ${slot + 1}`)
    return f
  }

  private labels(): [string, string] {
    return labelsFor(this.files[0]?.name ?? '', this.files[1]?.name ?? '')
  }

  private facts(f: Loaded, label: string): FileFacts {
    const sheet = f.book.sheets[f.mapping.sheet]
    const name = (i: number) => (f.mapping.header >= 0 && asText(sheet.rows[f.mapping.header][i])) || `Column ${i + 1}`
    const columns = Object.entries(f.mapping.columns).map(([role, i]) => `${ROLE_NAMES[role as Role]}: ${name(i)}`)
    if (f.mapping.text.length) columns.push(`Description: ${f.mapping.text.map(name).join(', ')}`)
    if (f.mapping.dayOrder) columns.push(`Dates such as 03/04 are read ${f.mapping.dayOrder === 'dmy' ? 'day first' : 'month first'}`)
    if (f.mapping.decimal) columns.push(`Decimal mark: ${f.mapping.decimal === '.' ? 'point' : 'comma'}`)
    if (f.mapping.swapDays) columns.push('Days and months that a spreadsheet had swapped were put right')
    return { label, name: f.name, size: f.bytes.length, hash: f.hash, format: FORMATS[f.book.format], notes: [...f.book.notes, `Sheet ${sheet.name}`], columns, findings: f.prepared.findings }
  }

  private view(f: Loaded): FileView {
    const sheet = f.book.sheets[f.mapping.sheet]
    const { prepared: p, mapping } = f
    const from = Math.max(0, mapping.header - 2)
    const totals = p.currencies.map((currency) => {
      const list = p.entries.filter((e) => e.currency === currency)
      return { currency, sum: list.reduce((s, e) => s + e.amount, 0), count: list.length }
    })
    return {
      name: f.name, size: f.bytes.length, format: f.book.format, encoding: f.encoding,
      sheets: f.book.sheets.map((s) => ({ name: s.name, rows: s.rows.length, hidden: !!s.hidden })),
      mapping, questions: f.questions, recalled: f.recalled,
      columns: describeColumns(sheet, mapping.header).map((c) => ({ heading: c.heading, sample: c.sample })),
      preview: sheet.rows.slice(from, from + 14).map((r, i) => ({ line: sheet.lines?.[from + i] ?? from + i + 1, cells: r.map(showCell) })),
      firstLines: sheet.rows.slice(0, 40).map((_, i) => sheet.lines?.[i] ?? i + 1),
      findings: p.findings, entries: p.entries.length, left: Object.values(p.skipped).reduce((n, l) => n + l.length, 0) - p.skipped.heading.length,
      scale: p.scale, totals: totals.sort((x, y) => y.count - x.count), period: period(p.entries),
    }
  }
}

const showCell = (c: Cell | undefined): string => (isDay(c) ? showDay(c.day) : c == null ? '' : String(c).slice(0, 120))

const today = (): number => Math.floor(Date.now() / 86_400_000)

/** File names without their endings, short enough for a sheet name and different from each other. */
export function labelsFor(a: string, b: string): [string, string] {
  const short = (s: string) => {
    const name = s.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_\s]+/g, ' ').trim() || 'File'
    return name.length > 23 ? `${name.slice(0, 22).trim()}…` : name
  }
  const [x, y] = [short(a), short(b)]
  return x.toLowerCase() === y.toLowerCase() ? [`${x.slice(0, 19)} (1)`, `${y.slice(0, 19)} (2)`] : [x, y]
}

async function sha256(bytes: Uint8Array): Promise<string> {
  // Only offered on secure pages. Without it the report simply leaves the line out.
  if (!globalThis.crypto?.subtle) return ''
  const hash = await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>)
  return [...new Uint8Array(hash)].map((v) => v.toString(16).padStart(2, '0')).join('')
}
