import { readFileSync } from 'node:fs'
import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { decodeText, findDelimiter, parseCsv } from '../src/core/csv'
import { isoOf } from '../src/core/dates'
import { openFile } from '../src/core/load'
import { isDay, type Cell, type Sheet } from '../src/core/types'
import { formatKind } from '../src/core/xlsx-read'
import { CAMT, EXCEL_2003, MT940, OFX, WEB } from './fixtures/files'

const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`fixtures/${name}`, import.meta.url)))
const show = (c: Cell | undefined) => (isDay(c) ? isoOf(c.day) : c ?? null)
const table = (s: Sheet) => s.rows.map((r) => r.map(show))
const text = (s: string) => openFile(new TextEncoder().encode(s))

describe('Excel workbooks', () => {
  it.each(['book.xlsx', 'book-libreoffice.xlsx'])('%s', (name) => {
    const book = openFile(fixture(name))
    expect(book.sheets.map((s) => [s.name, s.hidden])).toEqual([['Ledger & notes', false], ['Old', true]])
    const rows = table(book.sheets[0])
    const lines = book.sheets[0].lines!
    const at = (line: number) => rows[lines.indexOf(line)]
    expect(at(1)[0]).toBe('Example Trading Ltd')
    expect(lines).not.toContain(3)
    expect(at(4)).toEqual(['Posting date', 'Document no.', 'Description', 'Debit', 'Credit', 'Checked'])
    expect(at(5)).toEqual(['2026-12-01', 'INV-0012', 'Café <Münster> & Sons', 1234.56, null, 'TRUE'])
    expect(at(6).slice(0, 2)).toEqual(['2026-12-02', 'INV-0013'])
    expect(String(at(6)[2]).replace('\r', '')).toBe('Line one\nline two')
    expect(at(6)[4]).toBeCloseTo(0.3, 12)
    expect(at(7).slice(0, 2)).toEqual(['2026-12-03', 20261203001])
    expect(at(8)[2]).toBe('plain bold text')
    expect(at(9)[0]).toBe('09:05:00')
    expect(at(9)[3]).toBe(1500000)
    expect(book.notes.join()).toContain('1 hidden or filtered rows')
  })
  it('reads computed values of formulas', () => {
    const s = openFile(fixture('book-libreoffice.xlsx')).sheets[0]
    const rows = table(s)
    expect(rows[s.lines!.indexOf(7)][3]).toBeCloseTo(33.3333333, 6)
    expect(rows[s.lines!.indexOf(8)][1]).toBe('#DIV/0!')
  })
  it('knows the 1904 calendar', () => {
    expect(table(openFile(fixture('mac1904.xlsx')).sheets[0])).toEqual([['2026-12-26', 5]])
  })
  it('copes with prefixes, missing cell references and absolute paths', () => {
    const x = 'xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
    const file = zipSync({
      '_rels/.rels': strToU8('<Relationships><Relationship Id="a" Type="http://x/officeDocument" Target="/xl/workbook.xml"/></Relationships>'),
      'xl/workbook.xml': strToU8(`<x:workbook ${x} xmlns:r="r"><x:sheets><x:sheet name="A &gt; B" sheetId="1" r:id="R1"/></x:sheets></x:workbook>`),
      'xl/_rels/workbook.xml.rels': strToU8('<Relationships><Relationship Id="R1" Type="http://x/worksheet" Target="/xl/worksheets/Sheet.xml"/></Relationships>'),
      'xl/worksheets/Sheet.xml': strToU8(`<x:worksheet ${x}><x:sheetData><x:row><x:c t="inlineStr"><x:is><x:t>Amount</x:t></x:is></x:c><x:c><x:v>1</x:v></x:c></x:row><x:row><x:c/><x:c><x:v>2.5</x:v></x:c></x:row></x:sheetData></x:worksheet>`),
    })
    const book = openFile(file)
    expect(book.sheets[0].name).toBe('A > B')
    expect(table(book.sheets[0])).toEqual([['Amount', 1], [null, 2.5]])
  })
  it('tells dates from amounts by their format', () => {
    const kinds = Object.fromEntries([
      'yyyy\\-mm\\-dd', '[$-409]d-mmm-yy;@', 'dd/mm/yyyy hh:mm', 'mmmm', 'h:mm AM/PM', '[h]:mm:ss', 'General', '#,##0.00',
      '#,##0.00\\ [$₺-41F]', '[Red]-#,##0.00', '0.00E+00', '"day" 0', '_($* #,##0.00_)', '@',
    ].map((f) => [f, formatKind(f)]))
    expect(kinds).toEqual({
      'yyyy\\-mm\\-dd': 'date', '[$-409]d-mmm-yy;@': 'date', 'dd/mm/yyyy hh:mm': 'date', mmmm: 'date',
      'h:mm AM/PM': 'time', '[h]:mm:ss': 'time', General: 'number', '#,##0.00': 'number', '#,##0.00\\ [$₺-41F]': 'number',
      '[Red]-#,##0.00': 'number', '0.00E+00': 'number', '"day" 0': 'number', '_($* #,##0.00_)': 'number', '@': 'number',
    })
  })
})

describe('CSV', () => {
  it('handles quotes, line breaks and blank rows', () => {
    const { rows, lines } = parseCsv('a,"b ""x"", y",c\r\n\r\n1,"two\nlines",\n,,\n"open', ',')
    expect(rows).toEqual([['a', 'b "x", y', 'c'], ['1', 'two\nlines', null], ['open']])
    expect(lines).toEqual([1, 3, 5])
  })
  it('finds the delimiter even when amounts hold commas', () => {
    expect(findDelimiter('Date;Text;Amount\n01.12.2026;A;1.234,56\n02.12.2026;B;5,00\n')).toBe(';')
    expect(findDelimiter('Date,Text,Amount\n2026-12-01,"A; b",5.00\n')).toBe(',')
    expect(findDelimiter('Date\tText\tAmount\n2026-12-01\tA, b\t5.00\n')).toBe('\t')
  })
  it('obeys a sep= line and keeps row numbers', () => {
    const s = text('sep=|\na|b\n1|2\n').sheets[0]
    expect(s.rows).toEqual([['a', 'b'], ['1', '2']])
    expect(s.lines).toEqual([2, 3])
  })
  it.each([
    ['windows-1252', 'Café Zürich; naïve €', [0x43, 0x61, 0x66, 0xe9, 0x20, 0x5a, 0xfc, 0x72, 0x69, 0x63, 0x68, 0x3b, 0x20, 0x6e, 0x61, 0xef, 0x76, 0x65, 0x20, 0x80]],
    ['windows-1254', 'Açıklama;İşlem', [0x41, 0xe7, 0xfd, 0x6b, 0x6c, 0x61, 0x6d, 0x61, 0x3b, 0xdd, 0xfe, 0x6c, 0x65, 0x6d]],
    ['windows-1250', 'Opłata;Usługa', [0x4f, 0x70, 0xb3, 0x61, 0x74, 0x61, 0x3b, 0x55, 0x73, 0xb3, 0x75, 0x67, 0x61]],
    ['windows-1251', 'Дата;Сумма', [0xc4, 0xe0, 0xf2, 0xe0, 0x3b, 0xd1, 0xf3, 0xec, 0xec, 0xe0]],
    ['shift_jis', '日付;カード', [0x93, 0xfa, 0x95, 0x74, 0x3b, 0x83, 0x4a, 0x81, 0x5b, 0x83, 0x68]],
    ['gb18030', '日期;金额', [0xc8, 0xd5, 0xc6, 0xda, 0x3b, 0xbd, 0xf0, 0xb6, 0xee]],
    ['euc-kr', '날짜;금액', [0xb3, 0xaf, 0xc2, 0xa5, 0x3b, 0xb1, 0xdd, 0xbe, 0xd7]],
  ])('recognises %s', (encoding, expected, bytes) => {
    expect(decodeText(new Uint8Array(bytes))).toEqual({ text: expected, encoding })
  })
  it('recognises UTF-16 with and without a mark', () => {
    const utf16 = (s: string) => new Uint8Array(new Uint16Array([...s].map((c) => c.charCodeAt(0))).buffer)
    expect(decodeText(utf16('\ufeffDate;Şube')).encoding).toBe('utf-16le')
    expect(decodeText(utf16('Date;Text;Amount')).text).toBe('Date;Text;Amount')
  })
})

describe('bank files', () => {
  it('reads CAMT.053', () => {
    const book = text(CAMT)
    expect(book.format).toBe('camt')
    expect(table(book.sheets[0]).slice(1)).toEqual([
      ['2026-12-02', '2026-12-01', 500.5, 'EUR', 'INV-1001', 'Nord & Süd GmbH Invoice 1001 Invoice 1002'],
      ['2026-12-02', null, -50, 'EUR', 'B2', 'Fee'],
    ])
    expect(book.sheets[0].statement).toMatchObject({ account: 'DE02120300000000202051', currency: 'EUR', opening: { amount: 1000 }, closing: { amount: 1450.5 } })
    expect(book.notes[0]).toContain('1 pending')
  })
  it('reads MT940', () => {
    const book = text(MT940)
    expect(book.format).toBe('mt940')
    expect(table(book.sheets[0]).slice(1)).toEqual([
      ['2027-01-02', '2026-12-31', 500.5, 'EUR', 'INV-1001 B1', '/EXTRA/ GUTSCHRIFT INV-1001 Rechnung 1001 Dezember NORD UND SUED GMBH'],
      ['2026-12-31', '2026-12-31', -50, 'EUR', '', 'Fee for December'],
      ['2026-12-31', '2026-12-31', 25.5, 'EUR', 'X/Y', ''],
    ])
    expect(book.sheets[0].statement).toMatchObject({ opening: { amount: 1000 }, closing: { amount: 1476 } })
  })
  it('reads OFX', () => {
    const book = text(OFX)
    expect(book.format).toBe('ofx')
    expect(table(book.sheets[0]).slice(1)).toEqual([
      ['2026-12-03', null, -1200, 'USD', '1042', 'Rent & Co'],
      ['2026-12-04', null, 75.25, 'USD', 'F2', 'Deposit Desk sale'],
    ])
    expect(book.sheets[0].statement).toMatchObject({ account: '555', closing: { amount: 875.25 } })
  })
})

describe('other files', () => {
  it('reads a web page named .xls', () => {
    const book = text(WEB)
    expect(table(book.sheets[0])).toEqual([['Date', 'Amount'], ['01/12/2026', '1,234.50']])
  })
  it('reads the Excel 2003 XML format', () => {
    const book = text(EXCEL_2003)
    expect(table(book.sheets[0])).toEqual([['A', null, 1.5], ['2026-12-26']])
    expect(book.sheets[0].lines).toEqual([1, 5])
  })
  it.each([
    [[], 'empty'], [[0x25, 0x50, 0x44, 0x46, 0x2d], 'PDF'], [[0xd0, 0xcf, 0x11, 0xe0, 0], 'old .xls'], [[0x89, 0x50, 0x4e, 0x47], 'picture'],
    [[0x50, 0x4b, 3, 4, 0, 0], 'damaged'], [[1, 0, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74], 'not supported'],
  ])('explains why it cannot open a file (%#)', (bytes, words) => {
    expect(() => openFile(new Uint8Array(bytes))).toThrow(words)
  })
  it('never expands entities a file defines', () => {
    const bomb = '<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "aaaa"><!ENTITY b "&a;&a;">]>' + CAMT.slice(21).replace('Invoice 1001', '&b;')
    expect(String(text(bomb).sheets[0].rows[1][5])).toContain('&b;')
  })
})
