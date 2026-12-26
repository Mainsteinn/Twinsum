import { dayOf } from './dates'
import { cut } from './limits'
import type { Row, Sheet, Workbook } from './types'

export interface Decoded {
  text: string
  encoding: string
}

const decode = (bytes: Uint8Array, encoding: string, fatal = false) => new TextDecoder(encoding, { fatal }).decode(bytes)

/** Finds the text encoding. UTF-8 is certain when it fits; older encodings are judged by which letters they produce. */
export function decodeText(bytes: Uint8Array, encoding?: string): Decoded {
  if (encoding) return { text: decode(bytes, encoding), encoding }
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return { text: decode(bytes, 'utf-16le'), encoding: 'utf-16le' }
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return { text: decode(bytes, 'utf-16be'), encoding: 'utf-16be' }
  const head = bytes.subarray(0, 4000)
  let evenZeros = 0
  let oddZeros = 0
  head.forEach((b, i) => {
    if (b === 0) i % 2 ? oddZeros++ : evenZeros++
  })
  if (oddZeros > head.length / 5) return { text: decode(bytes, 'utf-16le'), encoding: 'utf-16le' }
  if (evenZeros > head.length / 5) return { text: decode(bytes, 'utf-16be'), encoding: 'utf-16be' }
  try {
    return { text: decode(bytes, 'utf-8', true), encoding: 'utf-8' }
  } catch {
    const guess = guessLegacy(bytes)
    return { text: decode(bytes, guess), encoding: guess }
  }
}

/** Words that head the columns of such files. Finding one settles the encoding. */
const HEADINGS = [
  ['shift_jis', /日付|金額|残高|摘要|入金|出金|取引/],
  ['gb18030', /日期|金额|余额|摘要|交易|借方|贷方/],
  ['big5', /日期|金額|餘額|摘要|交易/],
  ['euc-kr', /날짜|금액|잔액|적요|거래|입금|출금|일자/],
  ['windows-1251', /дата|сумма|сума|остаток|описание|дебет|назначение|операц/i],
  ['windows-1253', /ημερομ|ποσ[οό]|υπ[οό]λοιπο|περιγραφ|χρ[εέ]ωση/i],
] as const

/** Letters that come in runs in East Asian text. A lone one is an accented Latin letter read wrongly. */
const EAST_ASIAN = [
  ['shift_jis', /[\u3040-\u30ff\u4e00-\u9fff]{2,}/g, /[\u3040-\u30ff]/],
  ['euc-kr', /[\uac00-\ud7af]{2,}/g, /[\uac00-\ud7af]/],
  ['gb18030', /[\u4e00-\u9fff]{2,}/g, /[\u4e00-\u9fff]/],
] as const

function guessLegacy(bytes: Uint8Array): string {
  // Cut at a line end, so that no letter is split.
  const sample = bytes.length > 200_000 ? bytes.subarray(0, bytes.lastIndexOf(10, 200_000) + 1 || 200_000) : bytes
  for (const [encoding, word] of HEADINGS) if (word.test(decode(sample, encoding))) return encoding

  // In Latin languages accented letters share words with plain ones.
  let high = 0
  let upper = 0
  let mixed = 0
  let run = 0
  let plain = false
  for (let i = 0; i <= sample.length; i++) {
    const b = sample[i] ?? 0
    if (b >= 0x80) {
      high++
      run++
      if (b >= 0xc0) upper++
    } else if ((b | 32) >= 97 && (b | 32) <= 122) plain = true
    else {
      if (plain) mixed += run
      run = 0
      plain = false
    }
  }
  if (mixed / high < 0.5) {
    if (upper / high > 0.92) return 'windows-1251'
    for (const [encoding, letters, must] of EAST_ASIAN) {
      try {
        const text = decode(sample, encoding, true)
        const foreign = text.replace(/[\x00-\x7f]/g, '')
        if (must.test(text) && (text.match(letters)?.join('').length ?? 0) > foreign.length * 0.7) return encoding
      } catch {
        // The bytes do not fit this encoding.
      }
    }
  }
  const western = decode(sample, 'windows-1252')
  // Letters of Icelandic that are in fact Turkish, and signs inside words that are in fact Central European letters.
  if (/[ýþðÝÞÐ]/.test(western)) return 'windows-1254'
  if (/\p{L}[³¹¿œŸ\u009c\u009f£]|[³¹¿£]\p{L}/u.test(western)) return 'windows-1250'
  return 'windows-1252'
}

export const DELIMITERS = [';', '\t', ',', '|'] as const

export function parseCsv(text: string, delimiter: string, limit = Infinity): { rows: Row[]; lines: number[] } {
  const rows: Row[] = []
  const lines: number[] = []
  const end = text.length
  const comma = delimiter.charCodeAt(0)
  let at = text.charCodeAt(0) === 0xfeff ? 1 : 0
  let line = 0
  while (at < end && rows.length < limit) {
    const row: Row = []
    let filled = false
    line++
    for (;;) {
      let value: string
      if (text.charCodeAt(at) === 34) {
        // A quoted value, where "" stands for one quote and line breaks are allowed.
        let from = at + 1
        value = ''
        for (;;) {
          const quote = text.indexOf('"', from)
          if (quote < 0) {
            value += text.slice(from)
            at = end
            break
          }
          value += text.slice(from, quote)
          at = quote + 1
          if (text.charCodeAt(at) !== 34) break
          value += '"'
          from = at + 1
        }
        // Anything between the closing quote and the next delimiter still belongs to the value.
        const rest = at
        while (at < end && !stops(text.charCodeAt(at), comma)) at++
        value += text.slice(rest, at)
      } else {
        const from = at
        while (at < end && !stops(text.charCodeAt(at), comma)) at++
        value = text.slice(from, at)
      }
      if (!filled && value.trim() !== '') filled = true
      row.push(value === '' ? null : cut(value))
      if (at < end && text.charCodeAt(at) === comma) {
        at++
        if (at < end) continue
        row.push(null)
      }
      break
    }
    if (text.charCodeAt(at) === 13) at++
    if (text.charCodeAt(at) === 10) at++
    if (filled) {
      rows.push(row)
      lines.push(line)
    }
  }
  return { rows, lines }
}

const stops = (code: number, comma: number) => code === comma || code === 10 || code === 13

/** The delimiter that splits the first rows into the most columns, most evenly. */
export function findDelimiter(text: string): string {
  let best: string = ','
  let bestScore = 0
  for (const delimiter of DELIMITERS) {
    const widths = parseCsv(text, delimiter, 60).rows.map((r) => r.length)
    const counts = new Map<number, number>()
    for (const w of widths) if (w > 1) counts.set(w, (counts.get(w) ?? 0) + 1)
    for (const [width, count] of counts) {
      const score = (count / widths.length) * (width + 2)
      if (score > bestScore) {
        best = delimiter
        bestScore = score
      }
    }
  }
  return best
}

const DELIMITER_NAMES: Record<string, string> = { ';': 'semicolon', '\t': 'tab', ',': 'comma', '|': 'vertical bar' }

export function readCsv({ text, encoding }: Decoded): Workbook {
  // Excel lets a file name its own delimiter on the first line.
  const hint = /^\uFEFF?sep=(.)\r?\n/i.exec(text)
  const delimiter = hint ? hint[1] : findDelimiter(text)
  const { rows, lines } = parseCsv(hint ? text.slice(hint[0].length) : text, delimiter)
  const sheet: Sheet = { name: '', rows, lines: hint ? lines.map((l) => l + 1) : lines }
  const notes = [`Text encoding ${encoding}`, `Columns separated by ${DELIMITER_NAMES[delimiter] ?? delimiter}`]
  if (addYears(rows)) notes.push('DATEV file, whose first line gives the year of its days')
  return { format: 'csv', sheets: [sheet], notes }
}

/** The DATEV format writes 2 November as 0211 and names the start of the fiscal year once, in field 13 of its first line. */
function addYears(rows: Row[]): boolean {
  const [first, headings] = rows
  const start = /^(EXTF|DTVF)$/.test(String(first?.[0])) && /^(\d{4})(\d\d)\d\d$/.exec(String(first[12]))
  const at = headings?.indexOf('Belegdatum') ?? -1
  if (!start || at < 0) return false
  for (let i = 2; i < rows.length; i++) {
    const [, day, month] = /^(\d{1,2})(\d\d)$/.exec(String(rows[i][at])) ?? []
    // A fiscal year that starts in July ends in the next calendar year.
    const known = month ? dayOf(Number(start[1]) + (month < start[2] ? 1 : 0), Number(month), Number(day)) : null
    if (known !== null) rows[i][at] = { day: known }
  }
  return true
}
