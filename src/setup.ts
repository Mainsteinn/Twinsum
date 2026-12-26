import { headingsOf } from './core/columns'
import { finish } from './core/detect'
import { fold } from './core/text'
import type { DayOrder, DecimalMark, Mapping, Role, Sheet, Workbook } from './core/types'
import type { Signs } from './match/types'

/** What the person can choose about the comparison. */
export interface Rules {
  /** Days that may lie between the two dates of one payment. */
  days: number
  /** Accepted difference in money, such as 0.05. */
  tolerance: number
  /** Accepted difference in percent of the amount. */
  percent: number
  /** Whether to look for several rows that add up to one amount. */
  sums: boolean
  /** Null lets the amounts decide. */
  signs: Signs | null
}

export const USUAL: Rules = { days: 5, tolerance: 0, percent: 0, sums: true, signs: null }

/** A column by its heading. The number tells equal headings apart and stands alone when the file has none. */
type Place = [heading: string, nth: number]

export interface SavedFile {
  sheet: string
  headed: boolean
  columns: Partial<Record<Role, Place>>
  text: Place[]
  dayOrder: DayOrder | null
  decimal: DecimalMark | null
}

/** Everything needed to repeat the work with next month's files. It holds no amounts and no names from them. */
export interface Setup {
  setup: 1
  files: SavedFile[]
  rules: Rules
}

const namesOf = (sheet: Sheet, header: number): string[] => headingsOf(sheet, header).map((h) => fold(h).replace(/\s+/g, ' ').trim())

export function rememberFile(book: Workbook, m: Mapping): SavedFile {
  const sheet = book.sheets[m.sheet]
  const headed = m.header >= 0
  const names = namesOf(sheet, m.header)
  const place = (i: number): Place => (headed ? [names[i] ?? '', names.slice(0, i).filter((n) => n === (names[i] ?? '')).length] : ['', i])
  return {
    sheet: sheet.name,
    headed,
    columns: Object.fromEntries(Object.entries(m.columns).map(([role, i]) => [role, place(i)])),
    text: m.text.map(place),
    dayOrder: m.dayOrder,
    decimal: m.decimal,
  }
}

/** Finds the saved columns in a new file, even when they moved. Null when one of them is gone. */
export function applySaved(book: Workbook, saved: SavedFile): ReturnType<typeof finish> | null {
  const order = book.sheets.map((_, i) => i).sort((x, y) => Number(book.sheets[y].name === saved.sheet) - Number(book.sheets[x].name === saved.sheet))
  for (const s of order) {
    const sheet = book.sheets[s]
    for (let h = saved.headed ? 0 : -1; h < (saved.headed ? Math.min(60, sheet.rows.length) : 0); h++) {
      const draft = locate(sheet, s, h, saved)
      if (!draft) continue
      const done = finish(sheet, draft)
      // The new file speaks for itself where it can. Where it cannot, last time's answer holds.
      return finish(sheet, { ...done.mapping, dayOrder: done.mapping.dayOrder ?? saved.dayOrder, decimal: done.mapping.decimal ?? saved.decimal })
    }
  }
  return null
}

function locate(sheet: Sheet, index: number, header: number, saved: SavedFile): Mapping | null {
  const names = namesOf(sheet, header)
  const find = ([name, nth]: Place): number => {
    if (header < 0) return sheet.rows.some((r) => nth < r.length) ? nth : -1
    let seen = 0
    return names.findIndex((n) => n === name && seen++ === nth)
  }
  const columns: Mapping['columns'] = {}
  for (const [role, place] of Object.entries(saved.columns)) {
    const i = find(place)
    if (i < 0) return null
    columns[role as Role] = i
  }
  const text = saved.text.map(find)
  if (text.includes(-1)) return null
  return { sheet: index, header, columns, text, dayOrder: null, decimal: null, swapDays: null }
}

const ROLES: Role[] = ['date', 'valueDate', 'amount', 'debit', 'credit', 'direction', 'fee', 'status', 'balance', 'currency', 'reference']

/** Reads a saved setup. Nothing in it is trusted: anything that does not fit makes it invalid. */
export function parseSetup(text: string): Setup | null {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
  const isPlace = (v: unknown): v is Place => Array.isArray(v) && v.length === 2 && typeof v[0] === 'string' && Number.isInteger(v[1]) && v[1] >= 0 && v[1] < 1000
  if (!isObject(raw) || raw.setup !== 1 || !Array.isArray(raw.files) || raw.files.length > 2 || !isObject(raw.rules)) return null
  const files: SavedFile[] = []
  for (const f of raw.files) {
    if (!isObject(f) || typeof f.sheet !== 'string' || !isObject(f.columns) || !Array.isArray(f.text) || !f.text.every(isPlace)) return null
    const columns: SavedFile['columns'] = {}
    for (const role of ROLES) {
      const place = f.columns[role]
      if (place === undefined) continue
      if (!isPlace(place)) return null
      columns[role] = place
    }
    if (columns.amount && (columns.debit || columns.credit)) return null
    files.push({
      sheet: f.sheet, headed: f.headed !== false, columns, text: f.text,
      dayOrder: f.dayOrder === 'dmy' || f.dayOrder === 'mdy' || f.dayOrder === 'ymd' ? f.dayOrder : null,
      decimal: f.decimal === '.' || f.decimal === ',' ? f.decimal : null,
    })
  }
  const number = (v: unknown, usual: number, most: number) => (typeof v === 'number' && v >= 0 && v <= most ? v : usual)
  const r = raw.rules
  return {
    setup: 1,
    files,
    rules: {
      days: Math.round(number(r.days, USUAL.days, 90)),
      tolerance: number(r.tolerance, USUAL.tolerance, 1e6),
      percent: number(r.percent, USUAL.percent, 50),
      sums: r.sums !== false,
      signs: r.signs === 'same' || r.signs === 'reversed' || r.signs === 'ignore' ? r.signs : null,
    },
  }
}
