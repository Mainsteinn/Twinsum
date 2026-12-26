/** A calendar day, counted from 1970-01-01. Kept apart from numbers so an amount is never read as a date. */
export interface Day {
  day: number
}

export type Cell = string | number | Day | null
export type Row = Cell[]

export interface Balance {
  amount: number
  day: number | null
}

/** What a bank file says about itself, used to prove that no line is missing. */
export interface Statement {
  account: string
  currency: string
  opening: Balance | null
  closing: Balance | null
}

export interface Sheet {
  name: string
  rows: Row[]
  /** Row number in the source file of each entry in `rows`, 1-based. Absent when they simply count up from 1. */
  lines?: number[]
  hidden?: boolean
  statement?: Statement
}

export type Format = 'xlsx' | 'csv' | 'camt' | 'mt940' | 'ofx' | 'html'

export interface Workbook {
  format: Format
  sheets: Sheet[]
  /** Facts about how the file was read, for the audit trail: encoding, delimiter and so on. */
  notes: string[]
}

export type Role =
  | 'date'
  | 'valueDate'
  | 'amount'
  | 'debit'
  | 'credit'
  | 'direction'
  | 'fee'
  | 'status'
  | 'balance'
  | 'currency'
  | 'reference'

export type DayOrder = 'dmy' | 'mdy' | 'ymd'
export type DecimalMark = '.' | ','

/** How one sheet turns into entries. This is also what a saved recipe stores for each file. */
export interface Mapping {
  sheet: number
  /** Index of the header row, or -1 when the file has none. */
  header: number
  columns: Partial<Record<Role, number>>
  /** Columns joined into the description. */
  text: number[]
  dayOrder: DayOrder | null
  decimal: DecimalMark | null
  /** Whether real dates have day and month swapped by a spreadsheet and need repair. Null until known. */
  swapDays: boolean | null
}

export interface Entry {
  /** Row number as a person sees it in the source file. */
  row: number
  day: number | null
  /** Whole units of 10^-scale, so 12.34 at scale 2 is 1234. */
  amount: number
  currency: string
  reference: string
  text: string
}

export type Level = 'error' | 'warning' | 'note' | 'good'

export interface Finding {
  id: string
  level: Level
  title: string
  detail: string
  /** Source row numbers. */
  rows: number[]
}

export const isDay = (c: Cell | undefined): c is Day => typeof c === 'object' && c !== null
export const isBlank = (c: Cell | undefined): boolean => c == null || (typeof c === 'string' && c.trim() === '')
export const asText = (c: Cell | undefined): string => (c == null || isDay(c) ? '' : String(c).trim())
/** A dash or "n/a" is how people write "nothing". */
export const isNothing = (c: Cell | undefined): boolean => isBlank(c) || (typeof c === 'string' && /^\s*([-–—.*]+|n\/?a|null|nil|none)\s*$/i.test(c))
