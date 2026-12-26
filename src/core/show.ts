/** How numbers and dates appear on screen and in reports. */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "4 Dec 2026" reads the same everywhere, unlike 04/12/2026. */
export function showDay(day: number): string {
  const d = new Date(day * 86_400_000)
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

/** "6 to 8 Nov 2026", leaving out what both days share. */
export function showSpan(first: number, last: number): string {
  const [a, b] = [showDay(first).split(' '), showDay(last).split(' ')]
  if (first === last) return b.join(' ')
  return `${a.slice(0, a[2] !== b[2] ? 3 : a[1] !== b[1] ? 2 : 1).join(' ')} to ${b.join(' ')}`
}

const formats = new Map<number, Intl.NumberFormat>()

export function showAmount(value: number, scale: number): string {
  let f = formats.get(scale)
  if (!f) formats.set(scale, (f = new Intl.NumberFormat('en', { minimumFractionDigits: 2, maximumFractionDigits: Math.max(2, scale) })))
  // A real minus sign is easier to see than a hyphen.
  return f.format((value || 0) / 10 ** scale).replace('-', '\u2212')
}

export const count = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString('en')} ${n === 1 ? one : many}`
