import { strToU8, zipSync } from 'fflate'

export interface Style {
  bold?: boolean
  size?: number
  /** Hex without the hash. */
  color?: string
  fill?: string
  format?: string
  wrap?: boolean
  align?: 'right' | 'center'
  /** A thin line above, or the double line below that closes an account. */
  border?: 'above' | 'total'
}

export interface WriteCell {
  value: string | number | null
  /** Without the equals sign. The value is what the formula gives, so that viewers without a calculator show it too. */
  formula?: string
  style?: Style
}

export interface WriteSheet {
  name: string
  widths: number[]
  rows: (WriteCell | null)[][]
  /** Rows that stay in place when scrolling, counted from the top. */
  freeze?: number
  /** Index of the heading row that gets filter buttons. */
  filter?: number
}

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PACK = 'http://schemas.openxmlformats.org/package/2006'

/** Removes what XML cannot hold and escapes the rest. Excel reads "_x0041_" as a letter, so that is escaped too. */
export function xmlText(s: string): string {
  return s
    .slice(0, 32_000)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')
    .replace(/_(?=x[0-9A-Fa-f]{4}_)/g, '_x005F_')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export function columnName(index: number): string {
  let s = ''
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}

/** Sheet names may have 31 characters and must differ. */
export function sheetNames(wanted: string[]): string[] {
  const used = new Set<string>()
  return wanted.map((w) => {
    const clean = w.replace(/[[\]:*?/\\]/g, ' ').replace(/^'+|'+$/g, '').replace(/\s+/g, ' ').trim() || 'Sheet'
    let name = clean.slice(0, 31).trim()
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${clean.slice(0, 28 - String(n).length).trim()} (${n})`
    used.add(name.toLowerCase())
    return name
  })
}

/** How a formula names a sheet. */
export const quoted = (sheet: string): string => `'${sheet.replace(/'/g, "''")}'`

export function writeXlsx(sheets: WriteSheet[]): Uint8Array {
  const styles = new Styles()
  const strings = new Map<string, number>()
  let uses = 0
  const pages = sheets.map((sheet, n) => {
    const out: string[] = [HEAD, `<worksheet xmlns="${MAIN}">`]
    const pane = sheet.freeze ? `<pane ySplit="${sheet.freeze}" topLeftCell="A${sheet.freeze + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/>` : ''
    out.push(`<sheetViews><sheetView showGridLines="0" workbookViewId="0"${n ? '' : ' tabSelected="1"'}>${pane}</sheetView></sheetViews>`)
    out.push(`<cols>${sheet.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>`)
    sheet.rows.forEach((row, r) => {
      if (!row.length) return
      out.push(`<row r="${r + 1}">`)
      row.forEach((cell, c) => {
        if (!cell) return
        const at = `${columnName(c)}${r + 1}`
        const s = styles.index(cell.style)
        const attr = `r="${at}"${s ? ` s="${s}"` : ''}`
        const f = cell.formula ? `<f>${xmlText(cell.formula)}</f>` : ''
        if (cell.value === null) out.push(`<c ${attr}/>`)
        else if (typeof cell.value === 'number') out.push(`<c ${attr}>${f}<v>${cell.value}</v></c>`)
        else if (f) out.push(`<c ${attr} t="str">${f}<v>${xmlText(cell.value)}</v></c>`)
        else {
          let i = strings.get(cell.value)
          if (i === undefined) strings.set(cell.value, (i = strings.size))
          uses++
          out.push(`<c ${attr} t="s"><v>${i}</v></c>`)
        }
      })
      out.push('</row>')
    })
    out.push('</sheetData>')
    if (sheet.filter !== undefined && sheet.rows.length > sheet.filter + 1) {
      out.push(`<autoFilter ref="A${sheet.filter + 1}:${columnName(sheet.widths.length - 1)}${sheet.rows.length}"/>`)
    }
    out.push('<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToHeight="0"/></worksheet>')
    return out.join('').replace(`<worksheet xmlns="${MAIN}">`, `<worksheet xmlns="${MAIN}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>`)
  })
  const names = sheetNames(sheets.map((s) => s.name))
  const part = (type: string) => `application/vnd.openxmlformats-officedocument.spreadsheetml.${type}+xml`
  const files: Record<string, string> = {
    '[Content_Types].xml': `${HEAD}<Types xmlns="${PACK}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="${part('sheet.main')}"/><Override PartName="/xl/styles.xml" ContentType="${part('styles')}"/><Override PartName="/xl/sharedStrings.xml" ContentType="${part('sharedStrings')}"/>` +
      `${pages.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${part('worksheet')}"/>`).join('')}</Types>`,
    '_rels/.rels': `${HEAD}<Relationships xmlns="${PACK}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>${names.map((n, i) => `<sheet name="${xmlText(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    'xl/_rels/workbook.xml.rels': `${HEAD}<Relationships xmlns="${PACK}/relationships">${pages.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}` +
      `<Relationship Id="rId${pages.length + 1}" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId${pages.length + 2}" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
    'xl/styles.xml': styles.xml(),
    'xl/sharedStrings.xml': `${HEAD}<sst xmlns="${MAIN}" count="${uses}" uniqueCount="${strings.size}">${[...strings.keys()].map((s) => `<si><t xml:space="preserve">${xmlText(s)}</t></si>`).join('')}</sst>`,
  }
  pages.forEach((p, i) => (files[`xl/worksheets/sheet${i + 1}.xml`] = p))
  // A fixed date keeps the file identical for identical input.
  const at = new Date(2026, 0, 1)
  return zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, [strToU8(text), { mtime: at }]])))
}

class Styles {
  private readonly keys = new Map<string, number>([['{}', 0]])
  private readonly fonts = [this.font({})]
  private readonly fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>']
  private readonly borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>']
  private readonly formats: string[] = []
  private readonly cells = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>']

  index(style: Style = {}): number {
    const key = JSON.stringify(style)
    const known = this.keys.get(key)
    if (known !== undefined) return known
    const font = place(this.fonts, this.font(style))
    const fill = style.fill ? place(this.fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${style.fill}"/><bgColor indexed="64"/></patternFill></fill>`) : 0
    const line = (side: string, kind: string) => `<${side} style="${kind}"><color rgb="FF003323"/></${side}>`
    const border = !style.border ? 0 : place(this.borders, `<border><left/><right/>${line('top', 'thin')}${style.border === 'total' ? line('bottom', 'double') : '<bottom/>'}<diagonal/></border>`)
    const format = !style.format ? 0 : 164 + place(this.formats, style.format)
    const align = `<alignment vertical="top"${style.align ? ` horizontal="${style.align}"` : ''}${style.wrap ? ' wrapText="1"' : ''}/>`
    this.cells.push(`<xf numFmtId="${format}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${align}</xf>`)
    this.keys.set(key, this.cells.length - 1)
    return this.cells.length - 1
  }

  private font(s: Style): string {
    return `<font>${s.bold ? '<b/>' : ''}<sz val="${s.size ?? 11}"/><color rgb="FF${s.color ?? '1A2B25'}"/><name val="Calibri"/><family val="2"/></font>`
  }

  xml(): string {
    const list = (tag: string, items: string[]) => (items.length ? `<${tag} count="${items.length}">${items.join('')}</${tag}>` : '')
    return `${HEAD}<styleSheet xmlns="${MAIN}">${list('numFmts', this.formats.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${xmlText(f)}"/>`))}` +
      `${list('fonts', this.fonts)}${list('fills', this.fills)}${list('borders', this.borders)}` +
      `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>${list('cellXfs', this.cells)}` +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
  }
}

function place(list: string[], item: string): number {
  const at = list.indexOf(item)
  return at >= 0 ? at : list.push(item) - 1
}
