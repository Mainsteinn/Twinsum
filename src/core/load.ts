import { readCamt, readMt940, readOfx } from './bank'
import { decodeText, readCsv } from './csv'
import { MAX_FILE, placer, tooLarge } from './limits'
import { FileProblem } from './problem'
import type { Row, Workbook } from './types'
import { readXlsx } from './xlsx-read'
import { attribute, scan } from './xml'

const starts = (bytes: Uint8Array, ...head: number[]) => head.every((b, i) => bytes[i] === b)

/** Opens any supported file. The content decides what it is, because names such as .xls are often wrong. */
export function openFile(bytes: Uint8Array, encoding?: string): Workbook {
  if (!bytes.length) throw new FileProblem('This file is empty.')
  if (bytes.length > MAX_FILE) throw tooLarge()
  if (starts(bytes, 0x50, 0x4b, 3, 4)) return readXlsx(bytes)
  if (starts(bytes, 0xd0, 0xcf, 0x11, 0xe0)) {
    const locked = decodeText(bytes, 'utf-16le').text.includes('EncryptedPackage')
    throw new FileProblem(locked
      ? 'This workbook is protected with a password. Remove the password in your spreadsheet program, save it and try again.'
      : 'This is an old .xls workbook. Open it in your spreadsheet program and save it as .xlsx or CSV.')
  }
  if (starts(bytes, 0x25, 0x50, 0x44, 0x46))
    throw new FileProblem('PDF files cannot be compared reliably. Most banks also offer CSV, Excel, CAMT.053, MT940 or OFX for the same statement.')
  if (starts(bytes, 0x89, 0x50, 0x4e, 0x47) || starts(bytes, 0xff, 0xd8, 0xff))
    throw new FileProblem('This is a picture. Use the CSV, Excel or bank file it was made from.')
  const decoded = decodeText(bytes, encoding)
  const head = decoded.text.slice(0, 4000).replace(/^\uFEFF/, '').trimStart()
  if (/^OFXHEADER/i.test(head) || /<OFX>/i.test(head)) return readOfx(decoded.text)
  if (head.startsWith('<')) {
    if (/camt\.05[234]|<(\w+:)?BkToCstmr/.test(head)) return readCamt(decoded.text)
    if (head.includes('urn:schemas-microsoft-com:office:spreadsheet') && !/<html/i.test(head)) return readSpreadsheetMl(decoded.text)
    if (/<(html|table|!doctype html|meta|style|div)/i.test(head)) return readHtml(decoded.text)
    throw new FileProblem('This XML file is not a bank statement or a spreadsheet. Supported bank files are CAMT.053, MT940 and OFX.')
  }
  if (/^(\{1:|:\d{2}[A-Z]?:)/m.test(head) && /:60[FM]:/.test(decoded.text)) return readMt940(decoded.text)
  if (decoded.text.includes('\0'))
    throw new FileProblem('This file type is not supported. Use Excel (.xlsx), CSV, CAMT.053, MT940 or OFX.')
  return readCsv(decoded)
}

/** Many systems export a web page and name it .xls. */
function readHtml(html: string): Workbook {
  const tables: Row[][] = []
  let row: Row | null = null
  let column = 0
  let cell: string | null = null
  let span = 1
  let skip = false
  const place = placer()
  const endCell = () => {
    if (row && cell !== null) {
      place(row, column, cell.replace(/[\s\u00a0]+/g, ' ').trim() || null)
      column += span
    }
    cell = null
  }
  const endRow = () => {
    endCell()
    if (row?.some((c) => c !== null)) tables[tables.length - 1]?.push(row)
    row = null
  }
  scan(html, {
    open(name, raw) {
      const tag = name.toLowerCase()
      if (tag === 'table') tables.push([])
      else if (tag === 'style' || tag === 'script') skip = true
      else if (tag === 'tr') {
        endRow()
        row = []
        column = 0
      } else if (tag === 'td' || tag === 'th') {
        endCell()
        cell = ''
        span = Math.max(1, Number(attribute(raw, 'colspan')) || 1)
      } else if (tag === 'br' && cell !== null) cell += ' '
    },
    close(name) {
      const tag = name.toLowerCase()
      if (tag === 'td' || tag === 'th') endCell()
      else if (tag === 'tr' || tag === 'table') endRow()
      else if (tag === 'style' || tag === 'script') skip = false
    },
    text(s) {
      if (cell !== null && !skip) cell += s
    },
  })
  const largest = tables.reduce<Row[]>((a, b) => (b.length > a.length ? b : a), [])
  if (!largest.length) throw new FileProblem('This web page holds no table.')
  return { format: 'html', sheets: [{ name: '', rows: largest }], notes: ['The file is a web page saved as a spreadsheet'] }
}

/** The XML form that Excel 2003 wrote and some accounting systems still export. */
function readSpreadsheetMl(xml: string): Workbook {
  const sheets: Workbook['sheets'] = []
  let rows: Row[] = []
  let lines: number[] = []
  let row: Row = []
  let line = 0
  let column = 0
  let type = ''
  let value = ''
  let inData = false
  const place = placer()
  scan(xml, {
    open(name, raw, empty) {
      if (name === 'Worksheet') {
        rows = []
        lines = []
        line = 0
        sheets.push({ name: attribute(raw, 'ss:Name') ?? '', rows, lines })
      } else if (name === 'Row') {
        row = []
        column = 0
        line = Number(attribute(raw, 'ss:Index')) || line + 1
      } else if (name === 'Cell') column = Number(attribute(raw, 'ss:Index')) || column + 1
      else if (name === 'Data') {
        type = attribute(raw, 'ss:Type') ?? ''
        value = ''
        inData = !empty
      }
    },
    close(name) {
      if (name === 'Data') {
        inData = false
        const n = Number(value)
        place(row, column - 1, value === '' ? null : type === 'Number' && Number.isFinite(n) ? n : type === 'DateTime' ? value.slice(0, 10) : value)
      } else if (name === 'Row' && row.some((c) => c !== null)) {
        rows.push(row)
        lines.push(line)
      }
    },
    text(s) {
      if (inData) value += s
    },
  })
  if (!sheets.length) throw new FileProblem('This workbook holds no sheet.')
  return { format: 'xlsx', sheets, notes: ['Saved in the Excel 2003 XML format'] }
}
