import { westernDigits } from './text'
import type { DayOrder } from './types'

const MS = 86_400_000

/** Days since 1970-01-01, or null when there is no such day. */
export function dayOf(year: number, month: number, day: number): number | null {
  if (year < 1900 || year > 2199 || month < 1 || month > 12 || day < 1 || day > 31) return null
  const d = new Date(Date.UTC(year, month - 1, day))
  return d.getUTCDate() === day ? d.getTime() / MS : null
}

const converted = new Map<string, number | null>()

/** The same for a year of any calendar in use. What is 2026 elsewhere is 2569 in Thailand, 1405 in Iran and 1448 in some Arab countries. */
function dayInCalendar(year: number, month: number, day: number): number | null {
  if (year > 2400 && year < 2700) return dayOf(year - 543, month, day)
  if (year < 1300 || year > 1499) return dayOf(year, month, day)
  const key = `${year}-${month}-${day}`
  if (!converted.has(key)) converted.set(key, convert(year < 1425 ? 'persian' : 'islamic-umalqura', [year, month, day]))
  return converted.get(key)!
}

/** Moves a guess until the calendar of the browser shows it as the wanted day. */
function convert(calendar: string, wanted: [year: number, month: number, day: number]): number | null {
  const format = new Intl.DateTimeFormat('en-u-nu-latn', { calendar, year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' })
  const year = calendar === 'persian' ? 365.2422 : 354.367
  let guess = 20_000
  for (let i = 0; i < 9; i++) {
    const parts = format.formatToParts(guess * MS)
    const [y, m, d] = ['year', 'month', 'day'].map((type, k) => wanted[k] - parseInt(parts.find((p) => p.type === type)?.value ?? ''))
    if (!y && !m && !d) return guess
    const off = y * year + (m * year) / 12 + d
    guess += Math.round(off) || Math.sign(off)
  }
  return null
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

let weekdays: Set<string> | null = null

function isWeekday(word: string): boolean {
  weekdays ??= new Set(LOCALES.flatMap((locale) => (['long', 'short'] as const).flatMap((weekday) => {
    const format = new Intl.DateTimeFormat(locale, { weekday, timeZone: 'UTC' })
    return Array.from({ length: 7 }, (_, d) => plain(format.format(new Date(Date.UTC(2024, 0, 1 + d)))))
  })).concat('tues', 'thur', 'thurs'))
  return weekdays.has(plain(word))
}

/** A written date, or the three numbers of a form such as 03/04/2026, whose order is not known yet. */
export type Written = { day: number } | { a: number; b: number; c: number }

/** A year of two digits belongs to this century. From 50 on it is a Thai one, where 69 is 2026, and from 80 on one of the last century. */
export const fullYear = (y: number): number => (y > 99 ? y : y < 50 ? 2000 + y : y < 80 ? 2500 + y : 1900 + y)

/** The years before the first one of each era, in Japan and in Taiwan. */
const ERAS: Record<string, number> = { 令和: 2018, R: 2018, 平成: 1988, H: 1988, 民國: 1911, 民国: 1911, '': 1911 }

/** Reads the date in a cell and ignores any time of day after it. Returns null when it is not a date. */
export function readDate(raw: string): Written | null {
  if (/^\d{4}-\d\d-\d\d$/.test(raw)) return known(dayInCalendar(+raw.slice(0, 4), +raw.slice(5, 7), +raw.slice(8)))
  const s = westernDigits(raw.normalize('NFKC')).replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]|\s*\([日月火水木金土一二三四五六월화수목금토일]\)/g, '').trim()
  if (s.length < 6 || s.length > 40 || !/\d/.test(s)) return null
  const read = readPlain(s)
  if (read || !/^\p{L}|\p{L}\)?$/u.test(s)) return read
  // "Mo, 02.11.2026" and "2 Kasım 2026 Pazartesi"
  const day = /^(\p{L}[\p{L}\p{M}]+)\.?,?\s+(?=\d)|[\s,(]+(\p{L}[\p{L}\p{M}]+)\.?\)?$/u.exec(s)
  return day && isWeekday(day[1] ?? day[2]) ? readPlain(s.replace(day[0], '')) : null
}

function readPlain(s: string): Written | null {
  s = s.replace(/[\u2010-\u2015]/g, '-')
  // 2026年12月26日
  const cjk = /^(\d{4})\s*[年년]\s*(\d{1,2})\s*[月월]\s*(\d{1,2})\s*[日일]/.exec(s)
  if (cjk) return known(dayOf(+cjk[1], +cjk[2], +cjk[3]))
  s = s.replace(/\.\s+(?=\d)/g, '.')
  // The time of day, a time zone, and the Z of an ISO time.
  s = s.replace(/(?:T|[\s,]+(?:at\s+)?|-(?=\d\d?:))\d{1,2}[:.h]\d{2}(?:[:.]\d{2}(?:[.,:]\d+)?)?\s*(?:[ap]\.?m\.?)?\s*(?:Z|UTC|GMT|[-+]\d{2}:?\d{2})?$/i, '')
  let m = /^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})\.?$/.exec(s)
  if (m) return known(dayInCalendar(+m[1], +m[3], +m[4]))
  m = /^(\d{1,2})([-/. ])(\d{1,2})\2(\d{4}|\d{2})\.?$/.exec(s)
  if (m) return open(+m[1], +m[3], +m[4])
  // 令和8年11月30日, R8.11.30, 民國115年11月30日 and 115/11/30
  m = /^(令和|平成|民[國国]|[RH]|(?=1\d\d\D))\.?\s?(\d{1,3}|元)\s?[年/.-]\s?(\d{1,2})\s?[月/.-]\s?(\d{1,2})日?$/i.exec(s)
  if (m) return known(dayOf(ERAS[m[1].toUpperCase()] + (m[2] === '元' ? 1 : +m[2]), +m[3], +m[4]))
  if (/^\d{8}$/.test(s)) {
    const [first, last] = [+s.slice(0, 4), +s.slice(4)]
    return known(dayOf(first, +s.slice(4, 6), +s.slice(6))) ?? (last >= 1900 && last < 2200 ? open(+s.slice(0, 2), +s.slice(2, 4), last) : null)
  }
  if (!/\p{L}/u.test(s)) return null
  // Thai shortens its months to two letters with dots, as in ธ.ค.
  const words = s.replace(/(?<=[\u0e00-\u0e7f])\.(?=[\u0e00-\u0e7f])/g, '').split(/[\s,/.-]+/).filter(Boolean)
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
      } else if (!/^(de|del|of|the|den|di|г|р)$/i.test(w) && !isWeekday(w)) return null
    }
  }
  if (!month || numbers.length !== 2) return null
  const [x, y] = numbers
  if (x.length === 4) return known(dayInCalendar(+x, month, +y))
  if (y.length === 4 || y.length === 2) return known(dayInCalendar(fullYear(+y), month, +x))
  return null
}

const known = (day: number | null): Written | null => (day === null ? null : { day })

const ORDERS: DayOrder[] = ['dmy', 'mdy', 'ymd']
const open = (a: number, b: number, c: number): Written | null => (ORDERS.some((order) => settle({ a, b, c }, order) !== null) ? { a, b, c } : null)

/** 1 when the days run down the page, -1 when the newest stands on top, 0 when they do neither. */
export function runOf(days: number[]): number {
  let run = 0
  for (let i = 1; i < days.length; i++) {
    const step = Math.sign(days[i] - days[i - 1])
    if (step && run && step !== run) return 0
    run = step || run
  }
  return run
}

export function settle(w: Written, order: DayOrder): number | null {
  if ('day' in w) return w.day
  const { a, b, c } = w
  // A year of four digits shows itself, so there "year first" cannot be meant.
  if (order === 'ymd' && c < 100) return dayInCalendar(fullYear(a), b, c)
  return order === 'mdy' ? dayInCalendar(fullYear(c), a, b) : dayInCalendar(fullYear(c), b, a)
}
