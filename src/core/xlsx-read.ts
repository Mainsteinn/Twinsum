import { strFromU8, unzipSync } from 'fflate'
import { dayOf, fromSerial } from './dates'
import { FileProblem } from './problem'
import type { Cell, Row, Sheet, Workbook } from './types'
import { attribute, scan } from './xml'

const MAX_PART = 400_000_000
const MAX_TOTAL = 900_000_000

/** Unpacks the parts whose names pass. Sizes are checked before anything is unpacked, so a zip bomb never opens. */
function unpack(file: Uint8Array, wanted: (name: string) => boolean): Map<string, string> {
  let total = 0
  const parts = unzipSync(file, {
    filter: (f) => {
      if (!wanted(clean(f.name))) return false
      total += f.originalSize
      if (f.originalSize > MAX_PART || total > MAX_TOTAL)
        throw new FileProblem('This workbook is too large to open here. Split it into smaller files, or save the sheet as CSV.')
      return true
    },
  })
  return new Map(Object.entries(parts).map(([name, bytes]) => [clean(name), strFromU8(bytes)]))
}

const clean = (name: string) => name.replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase()

function resolve(base: string, target: string): string {
  if (target.startsWith('/')) return clean(target)
  const path = base.split('/').slice(0, -1)
  for (const step of target.split('/')) {
    if (step === '..') path.pop()
    else if (step !== '.') path.push(step)
  }
  return clean(path.join('/'))
}

function relations(xml: string | undefined, part: string): Map<string, { type: string; target: string }> {
  const map = new Map<string, { type: string; target: string }>()
  scan(xml ?? '', {
    open(name, raw) {
      if (name !== 'Relationship') return
      map.set(attribute(raw, 'Id') ?? '', {
        type: (attribute(raw, 'Type') ?? '').split('/').pop()!,
        target: resolve(part, attribute(raw, 'Target') ?? ''),
      })
    },
    close() {},
    text() {},
  })
  return map
}

const relsOf = (part: string) => part.replace(/([^/]*)$/, '_rels/$1.rels')

type Kind = 'number' | 'date' | 'time'

/** Whether a number format shows a date, a time of day, or a plain number. */
export function formatKind(code: string): Kind {
  const bare = code.split(';')[0].replace(/"[^"]*"|\\.|_.|\*./g, '').replace(/\[(?!h|m|s)[^\]]*\]/gi, '')
  if (/^general$/i.test(bare.trim())) return 'number'
  if (/[yd]|m{3}/i.test(bare)) return 'date'
  return /[hs]/i.test(bare) ? 'time' : 'number'
}

function builtIn(id: number): Kind {
  if ((id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 31) || id === 36 || (id >= 50 && id <= 58)) return 'date'
  return (id >= 18 && id <= 21) || (id >= 32 && id <= 35) || (id >= 45 && id <= 47) ? 'time' : 'number'
}

function readStyles(xml: string | undefined): Kind[] {
  const custom = new Map<string, Kind>()
  const kinds: Kind[] = []
  let inside = false
  scan(xml ?? '', {
    open(name, raw, empty) {
      if (name === 'numFmt') custom.set(attribute(raw, 'numFmtId') ?? '', formatKind(attribute(raw, 'formatCode') ?? ''))
      else if (name === 'cellXfs') inside = !empty
      else if (name === 'xf' && inside) {
        const id = attribute(raw, 'numFmtId') ?? '0'
        kinds.push(custom.get(id) ?? builtIn(Number(id)))
      }
    },
    close(name) {
      if (name === 'cellXfs') inside = false
    },
    text() {},
  })
  return kinds
}

/** Spreadsheets write control characters as _x000D_ and the like. */
const unescapeCell = (s: string) =>
  s.includes('_x') ? s.replace(/_x([0-9A-Fa-f]{4})_/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16))) : s

function readStrings(xml: string | undefined): string[] {
  const strings: string[] = []
  let value = ''
  let inText = false
  let phonetic = false
  scan(xml ?? '', {
    open(name, _raw, empty) {
      if (name === 'si') value = ''
      else if (name === 't') inText = !empty
      else if (name === 'rPh') phonetic = !empty
      if (name === 'si' && empty) strings.push('')
    },
    close(name) {
      if (name === 'si') strings.push(unescapeCell(value))
      else if (name === 't') inText = false
      else if (name === 'rPh') phonetic = false
    },
    text(s) {
      if (inText && !phonetic) value += s
    },
  })
  return strings
}

function columnOf(reference: string): number {
  let n = 0
  for (let i = 0; i < reference.length; i++) {
    const c = reference.charCodeAt(i) | 32
    if (c < 97 || c > 122) break
    n = n * 26 + c - 96
  }
  return n - 1
}

function clock(value: number): string {
  const seconds = Math.round((value % 1) * 86_400)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${two(Math.floor(seconds / 3600) % 24)}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`
}

function readSheet(xml: string, strings: string[], kinds: Kind[], shift: number) {
  const rows: Row[] = []
  const lines: number[] = []
  let hidden = 0
  let row: Row = []
  let line = 0
  let column = -1
  let type = ''
  let kind: Kind = 'number'
  let value = ''
  let collecting = false
  let filled = false

  const put = () => {
    const cell = toCell()
    if (cell === null || cell === '') return
    while (row.length < column) row.push(null)
    row[column] = cell
    filled = true
  }
  const toCell = (): Cell => {
    if (type === 'inlineStr') return unescapeCell(value)
    if (value === '') return null
    if (type === 's') return strings[Number(value)] ?? null
    if (type === 'str') return unescapeCell(value)
    if (type === 'e') return value
    if (type === 'b') return value === '1' ? 'TRUE' : 'FALSE'
    if (type === 'd') {
      const [y, m, d] = value.slice(0, 10).split('-').map(Number)
      const day = dayOf(y, m, d)
      return day === null ? value : { day }
    }
    const n = Number(value)
    if (Number.isNaN(n)) return value
    if (kind === 'date' && n >= 1) return { day: fromSerial(n) + shift }
    if (kind === 'time' && n >= 0 && n < 1) return clock(n)
    return n
  }

  scan(xml, {
    open(name, raw, empty) {
      if (name === 'c') {
        const r = attribute(raw, 'r')
        column = r ? columnOf(r) : column + 1
        type = attribute(raw, 't') ?? ''
        kind = kinds[Number(attribute(raw, 's') ?? -1)] ?? 'number'
        value = ''
      } else if (name === 'v' || name === 't') collecting = !empty
      else if (name === 'row') {
        row = []
        filled = false
        column = -1
        line = Number(attribute(raw, 'r') ?? line + 1)
        if (/^(1|true)$/.test(attribute(raw, 'hidden') ?? '') && !empty) hidden++
      }
    },
    close(name) {
      if (name === 'c') put()
      else if (name === 'v' || name === 't') collecting = false
      else if (name === 'row' && filled) {
        rows.push(row)
        lines.push(line)
      }
    },
    text(s) {
      if (collecting) value += s
    },
  })
  return { rows, lines, hidden }
}

export function readXlsx(file: Uint8Array): Workbook {
  let parts: Map<string, string>
  try {
    parts = unpack(file, (n) => /\.rels$/.test(n) || /(workbook|sharedstrings|styles)\d*\.xml$/.test(n))
  } catch (e) {
    if (e instanceof FileProblem) throw e
    throw new FileProblem('This workbook is damaged and cannot be opened. Open it in your spreadsheet program and save it again.')
  }
  const main = [...relations(parts.get('_rels/.rels'), '').values()].find((r) => r.type === 'officeDocument')?.target ??
    'xl/workbook.xml'
  const book = parts.get(main)
  if (book === undefined) {
    throw new FileProblem('This file is not an Excel workbook in the .xlsx format. Open it in your spreadsheet program and save it as .xlsx or CSV.')
  }
  const links = relations(parts.get(relsOf(main)), main)
  const partOf = (type: string) => parts.get([...links.values()].find((l) => l.type === type)?.target ?? '')
  const strings = readStrings(partOf('sharedStrings'))
  const kinds = readStyles(partOf('styles'))

  const found: { name: string; part: string; hidden: boolean }[] = []
  // Workbooks made on old Macs count days from 1904.
  let shift = 0
  scan(book, {
    open(name, raw) {
      if (name === 'workbookPr' && /^(1|true)$/.test(attribute(raw, 'date1904') ?? '')) shift = 1462
      if (name !== 'sheet') return
      const link = links.get(attribute(raw, 'id') ?? '')
      if (link?.type !== 'worksheet') return
      found.push({
        name: attribute(raw, 'name') ?? '',
        part: link.target,
        hidden: /hidden/i.test(attribute(raw, 'state') ?? ''),
      })
    },
    close() {},
    text() {},
  })

  const wanted = new Set(found.map((s) => s.part))
  const bodies = unpack(file, (n) => wanted.has(n))
  const notes: string[] = []
  const sheets = found.map<Sheet>(({ name, part, hidden }) => {
    const read = readSheet(bodies.get(part) ?? '', strings, kinds, shift)
    if (read.hidden) notes.push(`${read.hidden} hidden or filtered rows on sheet "${name}" were read too`)
    return { name, rows: read.rows, lines: read.lines, hidden }
  })
  return { format: 'xlsx', sheets, notes }
}
