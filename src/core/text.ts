/** The last three are the Arabic and the Persian way to write the same letter. */
const SPECIAL: Record<string, string> = { ı: 'i', ß: 'ss', ø: 'o', ł: 'l', đ: 'd', æ: 'ae', œ: 'oe', ð: 'd', þ: 'th', ي: 'ی', ى: 'ی', ك: 'ک' }

/** Lower case without accents, so "Çelik", "CELIK" and "çelik" are the same word. */
export function fold(s: string): string {
  // Most text is plain ASCII, which needs none of the slow steps.
  if (/^[\x20-\x7e]*$/.test(s)) return s.toLowerCase()
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[ıßøłđæœðþيىك]/g, (c) => SPECIAL[c])
    .normalize('NFC')
}

/** The digit 0 in Arabic, Persian, Hindi, Bengali and Thai. */
const ZEROS = [0x660, 0x6f0, 0x966, 0x9e6, 0xe50]

/** Digits of other scripts as 0 to 9. */
export const westernDigits = (s: string): string =>
  s.replace(/[\u0660-\u0669\u06F0-\u06F9\u0966-\u096F\u09E6-\u09EF\u0E50-\u0E59]/g, (c) => String(c.charCodeAt(0) - ZEROS.findLast((z) => z <= c.charCodeAt(0))!))

const DASHES = /[^\p{L}\p{N}]+/u
const UNSPACED = /[\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/

/** The words of a description. Scripts written without spaces are cut into pairs of letters. */
export function words(s: string): string[] {
  const out = new Set<string>()
  for (const w of fold(s).split(DASHES)) {
    if (w.length < 2 || /^\d+$/.test(w)) continue
    if (UNSPACED.test(w) && w.length > 2) for (let i = 0; i < w.length - 1; i++) out.add(w.slice(i, i + 2))
    else out.add(w)
  }
  return [...out]
}

/** Words that announce a document number, in the languages of common exports. */
const DOCUMENT = /^(?:check|cheque|chq|chk|ck|invoice|inv|bill|receipt|voucher|document|doc|order|po|ref|reference|no|nr|num|payout|batch|credit|cn|rechnung|re|rg|rnr|beleg|scheck|facture|fact|fac|factura|fra|fattura|ft|fatura|faktura|fak|fv|factuur|cek|dekont|belge|fis|makbuz|счет|счёт|№)$/

/**
 * Codes that may identify an entry: document numbers, cheque numbers, bank references.
 * "INV-0012", "inv 12" and "Invoice no. 12" all give "#12". Letters that belong to the code give "inv12" as well.
 * The day of the entry tells years such as 2026 from numbers such as 2001.
 */
export function codes(reference: string, text: string, day: number | null = null): string[] {
  const year = day === null ? 0 : new Date(day * 86_400_000).getUTCFullYear()
  const out = new Set<string>()
  const ref = fold(reference).trim()
  // The reference column names a document even when its number is short.
  const short = /^([\p{L}]{0,6})[-_/.#: ]*0*(\d{1,3})$/u.exec(ref)
  if (short) out.add(`#${short[2]}`)
  for (const flat of [ref, fold(text)]) {
    for (const [part] of flat.matchAll(/[\p{L}\p{N}]+(?:[-_/.#:][\p{L}\p{N}]+)*/gu)) {
      if (!/\d/.test(part) || looksLikeDate(part, year)) continue
      const joined = part.replace(/[^\p{L}\p{N}]/gu, '')
      if (joined.length >= 4 && /\p{L}/u.test(joined)) out.add(trimZeros(joined))
      for (const [digits] of part.matchAll(/\d+/g)) {
        const n = digits.replace(/^0+/, '')
        if (n.length >= 4) out.add(`#${n}`)
      }
    }
    for (const m of flat.matchAll(/(\p{L}{2,9})[ .:#-]{0,3}(\d{1,12})(?![\d.,/-]{0,20}\d)/gu)) {
      if (DOCUMENT.test(m[1])) out.add(`#${m[2].replace(/^0+/, '') || '0'}`)
    }
  }
  return [...out]
}

const trimZeros = (s: string) => s.replace(/(^|\p{L})0+(?=\d)/gu, '$1')

function looksLikeDate(s: string, year: number): boolean {
  if (/^\d{1,2}([-/.])\d{1,2}\1(\d{2}|\d{4})$/.test(s) || /^(19|20)\d{2}([-/.])\d{1,2}(\3\d{1,2})?$/.test(s)) return true
  if (/^(19|20)\d{2}$/.test(s)) return !year || Math.abs(Number(s) - year) <= 2
  return /^(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/.test(s)
}

/** 1 for the same word, less for a cut-off or misspelt one, 0 for a different one. */
export function sameWord(a: string, b: string): number {
  if (a === b) return 1
  const [short, long] = a.length < b.length ? [a, b] : [b, a]
  if (short.length >= 4 && long.startsWith(short)) return 0.85
  if (short.length >= 5 && long.length - short.length <= 1 && withinOneEdit(short, long)) return 0.75
  return 0
}

function withinOneEdit(short: string, long: string): boolean {
  let i = 0
  while (i < short.length && short[i] === long[i]) i++
  if (short.length === long.length) {
    return short.slice(i + 1) === long.slice(i + 1) ||
      (short[i] === long[i + 1] && short[i + 1] === long[i] && short.slice(i + 2) === long.slice(i + 2))
  }
  return short.slice(i) === long.slice(i + 1)
}
