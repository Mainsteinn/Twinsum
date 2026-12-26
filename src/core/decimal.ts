import { westernDigits } from './text'
import type { DecimalMark } from './types'

/**
 * Amounts are read as written, digit by digit, and kept as whole numbers.
 * They never pass through binary fractions, so sums are exact.
 */
export interface Amount {
  negative: boolean
  /** All digits without separators, e.g. "123456" for 1,234.56. */
  digits: string
  decimals: number
  currency: string
  /** A CR or DR mark next to the number. */
  mark: 'CR' | 'DR' | ''
}

const SYMBOLS: Record<string, string> = {
  '€': 'EUR', '£': 'GBP', '₺': 'TRY', '円': 'JPY', '원': 'KRW', 'ГРН': 'UAH', TL: 'TRY', '₹': 'INR', RS: 'INR', '₽': 'RUB', 'РУБ': 'RUB', '₩': 'KRW',
  '₪': 'ILS', '₫': 'VND', '₴': 'UAH', '₦': 'NGN', '₱': 'PHP', '฿': 'THB', '₸': 'KZT', '₼': 'AZN', '₾': 'GEL',
  '₡': 'CRC', '₲': 'PYG', '₵': 'GHS', '₭': 'LAK', '₮': 'MNT', '৳': 'BDT', US$: 'USD', A$: 'AUD', AU$: 'AUD',
  C$: 'CAD', CA$: 'CAD', NZ$: 'NZD', HK$: 'HKD', S$: 'SGD', R$: 'BRL', NT$: 'TWD', MX$: 'MXN', 'ZŁ': 'PLN',
  'KČ': 'CZK', FT: 'HUF', LEI: 'RON', 'ЛВ': 'BGN', 'SFR': 'CHF', FR: 'CHF', RM: 'MYR', RP: 'IDR', 'S/': 'PEN',
  // Shared by several countries, so they stay as they are.
  $: '$', '¥': '¥', KR: 'kr',
}
const CODES = new Set(Intl.supportedValuesOf('currency'))

/** The ISO code for a symbol or code, the symbol itself when it is ambiguous, or null when it is not a currency. */
export function currencyOf(word: string): string | null {
  const w = word.normalize('NFKC').trim().toUpperCase()
  if (CODES.has(w)) return w
  return SYMBOLS[w] ?? null
}

/** One spelling for each kind of digit, space, minus sign and apostrophe. */
function tidy(s: string): string {
  return westernDigits(s.normalize('NFKC'))
    .replace(/\u066B/g, '.')
    .replace(/[\u066C]/g, "'")
    .replace(/[\u2010-\u2015\u2212\uFE63\uFF0D]/g, '-')
    .replace(/[\u2018\u2019\u02BC\u00B4`]/g, "'")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

interface Pieces {
  negative: boolean
  body: string
  currency: string
  mark: Amount['mark']
}

/** Every amount is looked at twice, first for its style and then for its value. */
let last: { raw: string; pieces: Pieces | null } = { raw: '', pieces: null }

function split(raw: string): Pieces | null {
  if (raw !== last.raw) last = { raw, pieces: /^\d[\d.,]*$/.test(raw) && raw.length < 60 ? { negative: false, body: raw.replace(/[.,]$/, ''), currency: '', mark: '' } : take(raw) }
  return last.pieces
}

function take(raw: string): Pieces | null {
  // In "Rs.500" the dot belongs to the abbreviation, not to the number.
  const s = tidy(raw).replace(/(\p{L})\./gu, '$1 ').replace(/\((\p{L}{1,2})\)$/u, '$1').trim()
  if (s.length > 60) return null
  const m = /^([^0-9.,]*)([.,]?[0-9][0-9., ']*)([^0-9]*)$/.exec(s)
  if (!m) return null
  let negative = false
  let currency = ''
  let mark: Amount['mark'] = ''
  let body = m[2].trim()
  let after = m[3]
  // "50,-" is how several countries write a round amount. It is not a minus sign.
  if (/[.,]$/.test(body) && /^-{1,2}(?!\S)/.test(after)) after = after.replace(/^-+/, '')
  body = body.replace(/[.,]$/, '')
  if (/\(/.test(m[1]) !== /\)/.test(after)) return null
  if (/\(/.test(m[1])) negative = true
  for (const side of [m[1], after]) {
    const signs = side.match(/[-+]/g) ?? []
    if (signs.length > 1) return null
    if (signs[0] === '-') negative = !negative
    for (const word of side.replace(/[-+()]/g, ' ').trim().split(' ')) {
      if (!word) continue
      const w = word.toUpperCase()
      // "S" and "H" in German, "B" and "A" in Turkish. After whole numbers such letters mean something else.
      if (/^[CD]R?$/.test(w) || (/^[SHBA]$/.test(w) && /[.,]\d\d$/.test(body))) {
        if (mark) return null
        mark = /^[CHA]/.test(w) ? 'CR' : 'DR'
        continue
      }
      const code = currencyOf(word)
      if (!code || currency) return null
      currency = code
    }
  }
  return { negative, body, currency, mark }
}

export type Evidence = 'dot' | 'comma' | 'either' | 'none'

/** Which decimal mark a single written number proves, if any. "1,234" proves nothing. */
export function decimalEvidence(raw: string): Evidence {
  const p = split(raw)
  if (!p) return 'none'
  const b = p.body
  const dot = b.lastIndexOf('.')
  const comma = b.lastIndexOf(',')
  if (dot < 0 && comma < 0) return 'none'
  if (dot >= 0 && comma >= 0) return dot > comma ? 'dot' : 'comma'
  const mark = dot >= 0 ? '.' : ','
  const self: Evidence = mark === '.' ? 'dot' : 'comma'
  const at = Math.max(dot, comma)
  if (b.indexOf(mark) !== at) return mark === '.' ? 'comma' : 'dot'
  const before = b.slice(0, at)
  const after = b.slice(at + 1)
  if (after.length !== 3) return self
  if (/[ ']/.test(before) || before.length > 3 || before === '' || before.startsWith('0')) return self
  return 'either'
}

/** Reads a written amount, or returns null when it is not one. */
export function parseAmount(raw: string, decimal: DecimalMark): Amount | null {
  const e = /^([-+]?)(\d+)(?:[.,](\d+))?e([-+]?\d{1,2})$/i.exec(tidy(raw))
  if (e) return fromNumber(Number(`${e[1]}${e[2]}.${e[3] ?? '0'}e${e[4]}`))
  const p = split(raw)
  if (!p) return null
  const parts = p.body.split(decimal)
  if (parts.length > 2) return null
  const [whole, fraction = ''] = parts
  if (/\D/.test(fraction)) return null
  if (/\D/.test(whole)) {
    const groups = whole.split(/[., ']/)
    // Thousands in threes, or the Indian 12,34,567 with pairs above the first three.
    const good = groups.length > 1 && groups[0].length >= 1 && groups[0].length <= 3 &&
      groups[groups.length - 1].length === 3 && groups.slice(1, -1).every((g) => g.length === 3 || g.length === 2)
    if (!good) return null
    if (new Set(whole.replace(/\d/g, '')).size > 1) return null
  }
  const digits = (whole.replace(/\D/g, '') + fraction).replace(/^0+(?=\d)/, '')
  return { negative: p.negative && /[1-9]/.test(digits), digits, decimals: fraction.length, currency: p.currency, mark: p.mark }
}

/** A stored spreadsheet number. Fifteen digits is what the spreadsheet itself guarantees. */
export function fromNumber(n: number): Amount | null {
  if (!Number.isFinite(n) || Math.abs(n) >= 1e15) return null
  const s = Math.abs(Number(n.toPrecision(15)))
  const text = s !== 0 && s < 1e-6 ? s.toFixed(12) : String(s)
  const [whole, fraction = ''] = text.split('.')
  const digits = (whole + fraction).replace(/^0+(?=\d)/, '')
  return { negative: n < 0 && /[1-9]/.test(digits), digits, decimals: fraction.length, currency: '', mark: '' }
}

export interface Scaled {
  value: number
  /** True when digits beyond the scale were rounded away. */
  rounded: boolean
}

/** The amount in whole units of 10^-scale, or null when it is too large to stay exact. */
export function toScale(a: Amount, scale: number): Scaled | null {
  let digits = a.digits
  let rounded = false
  if (a.decimals <= scale) digits += '0'.repeat(scale - a.decimals)
  else {
    const cut = a.decimals - scale
    const padded = digits.padStart(cut + 1, '0')
    const tail = padded.slice(-cut)
    digits = padded.slice(0, -cut)
    rounded = /[1-9]/.test(tail)
    if (tail[0] >= '5') digits = String(BigInt(digits) + 1n)
  }
  const value = Number(digits)
  if (!Number.isSafeInteger(value)) return null
  return { value: a.negative && value !== 0 ? -value : value, rounded }
}

/** The sum of two amounts, exact, or null when it is too large to stay so. */
export function plus(a: Amount, b: Amount): Amount | null {
  const scale = Math.max(a.decimals, b.decimals)
  const [x, y] = [toScale(a, scale), toScale(b, scale)]
  const sum = x && y ? x.value + y.value : NaN
  return Number.isSafeInteger(sum) ? { negative: sum < 0, digits: String(Math.abs(sum)), decimals: scale, currency: a.currency || b.currency, mark: '' } : null
}

export const turned = (a: Amount): Amount => ({ ...a, negative: !a.negative })

/** The side that a mark beside the number stands for: 1 for credit, -1 for debit, 0 without a mark. */
export const sideOf = (a: Amount | null): number => (a?.mark === 'CR' ? 1 : a?.mark === 'DR' ? -1 : 0)

/** Plain decimal text such as "-1234.50", exact, for files. */
export function toPlain(value: number | bigint, scale: number): string {
  const v = BigInt(value)
  const s = (v < 0n ? -v : v).toString().padStart(scale + 1, '0')
  const text = scale ? `${s.slice(0, -scale)}.${s.slice(-scale)}` : s
  return v < 0n ? `-${text}` : text
}
