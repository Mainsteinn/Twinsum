import type { DayOrder } from './types'

const MS = 86_400_000

/** Days since 1970-01-01, or null when there is no such day. */
export function dayOf(year: number, month: number, day: number): number | null {
  if (year < 1900 || year > 2199 || month < 1 || month > 12 || day < 1 || day > 31) return null
  const d = new Date(Date.UTC(year, month - 1, day))
  return d.getUTCDate() === day ? d.getTime() / MS : null
}

export function isoOf(day: number): string {
  return new Date(day * MS).toISOString().slice(0, 10)
}

/** Spreadsheets count days from the end of 1899. */
export const fromSerial = (serial: number): number => Math.floor(serial) - 25_569
export const toSerial = (day: number): number => day + 25_569

const LOCALES = [
  'en', 'de', 'fr', 'es', 'it', 'pt', 'nl', 'tr', 'pl', 'sv', 'da', 'nb', 'fi', 'cs', 'hu', 'ro', 'ru', 'uk', 'el',
  'id', 'vi', 'ar', 'he', 'hi', 'th',
]

const plain = (s: string) => s.toLocaleLowerCase('en').normalize('NFKD').replace(/[\p{M}.']/gu, '').replace(/ı/g, 'i').trim()

let names: Map<string, number> | null = null

/** Month names and short names in many languages. A word that means different months in two of them is left out. */
function months(): Map<string, number> {
  if (names) return names
  names = new Map()
  const clash = new Set<string>()
  const add = (word: string, month: number) => {
    const w = plain(word)
    if (!/\p{L}{2}/u.test(w)) return
    const known = names!.get(w)
    if (known && known !== month) clash.add(w)
    else names!.set(w, month)
  }
  for (const locale of LOCALES) {
    for (const month of ['long', 'short'] as const) {
      const alone = new Intl.DateTimeFormat(locale, { month, calendar: 'gregory', timeZone: 'UTC' })
      const inDate = new Intl.DateTimeFormat(locale, { month, day: 'numeric', calendar: 'gregory', timeZone: 'UTC' })
      for (let m = 1; m <= 12; m++) {
        const date = new Date(Date.UTC(2024, m - 1, 15))
        add(alone.format(date), m)
        add(inDate.formatToParts(date).find((p) => p.type === 'month')?.value ?? '', m)
      }
    }
  }
  add('sept', 9)
  for (const w of clash) names.delete(w)
  return names
}

/** A written date. `a` and `b` are the two short numbers of a form such as 03/04/2026, whose order is not known yet. */
export type Written = { day: number } | { a: number; b: number; year: number }

const fullYear = (y: string): number => (y.length === 2 ? (Number(y) < 80 ? 2000 : 1900) + Number(y) : Number(y))

/** Reads the date in a cell and ignores any time of day after it. Returns null when it is not a date. */
export function readDate(raw: string): Written | null {
  let s = raw.normalize('NFKC').replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '').trim()
  if (s.length < 6 || s.length > 40 || !/\d/.test(s)) return null
  s = s.replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/[\u2010-\u2015]/g, '-')
  // 2026年12月26日
  const cjk = /^(\d{4})\s*[年년]\s*(\d{1,2})\s*[月월]\s*(\d{1,2})\s*[日일]/.exec(s)
  if (cjk) return known(dayOf(+cjk[1], +cjk[2], +cjk[3]))
  s = s.replace(/\.\s+(?=\d)/g, '.')
  // The time of day, a time zone, and the Z of an ISO time.
  s = s.replace(/(?:T|[\s,]+(?:at\s+)?)\d{1,2}[:.h]\d{2}(?:[:.]\d{2}(?:[.,]\d+)?)?\s*(?:[ap]\.?m\.?)?\s*(?:Z|UTC|GMT|[-+]\d{2}:?\d{2})?$/i, '')
  let m = /^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})\.?$/.exec(s)
  if (m) return known(dayOf(+m[1], +m[3], +m[4]))
  m = /^(\d{1,2})([-/. ])(\d{1,2})\2(\d{4}|\d{2})\.?$/.exec(s)
  if (m) return { a: +m[1], b: +m[3], year: fullYear(m[4]) }
  m = /^(\d{4})(\d{2})(\d{2})$/.exec(s)
  if (m) {
    const day = dayOf(+m[1], +m[2], +m[3])
    if (day !== null) return { day }
    return { a: +s.slice(0, 2), b: +s.slice(2, 4), year: +s.slice(4) }
  }
  if (!/\p{L}/u.test(s)) return null
  const words = s.split(/[\s,/.-]+/).filter(Boolean)
  let month = 0
  const numbers: string[] = []
  for (const w of words) {
    const digits = /^(\d{1,4})(?:st|nd|rd|th|er|º|ª)?$/i.exec(w)
    if (digits) numbers.push(digits[1])
    else {
      const found = months().get(plain(w))
      if (found) {
        if (month) return null
        month = found
      } else if (!/^(de|del|of|the|den|di)$/i.test(w) && !WEEKDAY.test(w)) return null
    }
  }
  if (!month || numbers.length !== 2) return null
  const [x, y] = numbers
  if (x.length === 4) return known(dayOf(+x, month, +y))
  if (y.length === 4 || y.length === 2) return known(dayOf(fullYear(y), month, +x))
  return null
}

const WEEKDAY = /^\p{L}{2,12}day$|^(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)$/iu

const known = (day: number | null): Written | null => (day === null ? null : { day })

export function settle(w: Written, order: DayOrder): number | null {
  if ('day' in w) return w.day
  return order === 'dmy' ? dayOf(w.year, w.b, w.a) : dayOf(w.year, w.a, w.b)
}
