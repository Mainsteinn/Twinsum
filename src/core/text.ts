const SPECIAL: Record<string, string> = { ı: 'i', ß: 'ss', ø: 'o', ł: 'l', đ: 'd', æ: 'ae', œ: 'oe', ð: 'd', þ: 'th' }

/** Lower case without accents, so "Çelik", "CELIK" and "çelik" are the same word. */
export function fold(s: string): string {
  // Most text is plain ASCII, which needs none of the slow steps.
  if (/^[\x20-\x7e]*$/.test(s)) return s.toLowerCase()
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[ıßøłđæœðþ]/g, (c) => SPECIAL[c])
    .normalize('NFC')
}

/** Words that name a kind of payment and not who paid, so they say little about a match. */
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

/**
 * Codes that may identify an entry: document numbers, cheque numbers, bank references.
 * "INV-0012", "inv 12" and "INV12" all give "inv12"; a longer number also counts without its letters.
 */
export function codes(s: string): string[] {
  const out = new Set<string>()
  const flat = fold(s)
  for (const [part] of flat.matchAll(/[\p{L}\p{N}]+(?:[-_/.#:][\p{L}\p{N}]+)*/gu)) {
    if (!/\d/.test(part) || looksLikeDate(part)) continue
    const joined = part.replace(/[^\p{L}\p{N}]/gu, '')
    if (joined.length >= 4 && /\p{L}/u.test(joined)) out.add(trimZeros(joined))
    for (const [digits] of part.matchAll(/\d+/g)) {
      const n = digits.replace(/^0+/, '')
      if (n.length >= 4) out.add(n)
    }
  }
  // "inv 0012", "no. 4471"
  for (const m of flat.matchAll(/(\p{L}{2,5})[ .:#]{1,2}(\d{1,12})(?![\d.,/-]*\d)/gu)) out.add(m[1] + (m[2].replace(/^0+/, '') || '0'))
  return [...out]
}

const trimZeros = (s: string) => s.replace(/(^|\p{L})0+(?=\d)/gu, '$1')

function looksLikeDate(s: string): boolean {
  if (/^\d{1,2}([-/.])\d{1,2}\1(\d{2}|\d{4})$/.test(s) || /^(19|20)\d{2}([-/.])\d{1,2}(\3\d{1,2})?$/.test(s)) return true
  if (/^(19|20)\d{2}$/.test(s)) return true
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
