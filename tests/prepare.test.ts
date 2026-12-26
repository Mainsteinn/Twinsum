import { describe, expect, it } from 'vitest'
import { dayOf, isoOf } from '../src/core/dates'
import { detect } from '../src/core/detect'
import { openFile } from '../src/core/load'
import { prepare } from '../src/core/prepare'
import type { Mapping, Workbook } from '../src/core/types'

const TODAY = dayOf(2026, 12, 26)!
const open = (s: string) => openFile(new TextEncoder().encode(s.trim().replace(/^ +/gm, '')))
function read(input: string | Workbook, change: Partial<Mapping> = {}) {
  const book = typeof input === 'string' ? open(input) : input
  const { mapping, questions } = detect(book)
  const p = prepare(book, { ...mapping, ...change }, TODAY)
  return {
    ...p, mapping, questions,
    rows: p.entries.map((e) => [e.day === null ? null : isoOf(e.day), e.amount, e.currency, e.reference, e.text]),
    ids: p.findings.map((f) => f.id),
  }
}

describe('exports from around the world', () => {
  it('United States, with a summary above the table', () => {
    const p = read(`
      Description,,Summary Amt.
      Beginning balance as of 12/01/2026,,"1,000.00"
      Ending balance as of 12/26/2026,,"2,154.50"

      Date,Description,Amount,Running Bal.
      12/01/2026,Beginning balance as of 12/01/2026,,"1,000.00"
      12/02/2026,"CHECK 1042","-45.50","954.50"
      12/15/2026,"DEPOSIT, BRANCH","1,200.00","2,154.50"`)
    expect(p.mapping.header).toBe(3)
    expect(p.questions).toEqual([])
    expect(p.rows).toEqual([['2026-12-02', -4550, '', '', 'CHECK 1042'], ['2026-12-15', 120000, '', '', 'DEPOSIT, BRANCH']])
    expect(p.opening).toBe(100000)
  })
  it('Germany', () => {
    const p = read(`
      "Auftragskonto";"Buchungstag";"Valutadatum";"Buchungstext";"Verwendungszweck";"Beguenstigter/Zahlungspflichtiger";"Kontonummer";"BLZ";"Betrag";"Waehrung";"Info"
      "DE1";"02.12.26";"02.12.26";"LASTSCHRIFT";"RE 1001";"Muster GmbH";"DE22";"XX";"-1.045,90";"EUR";"Umsatz gebucht"
      "DE1";"03.12.26";"04.12.26";"GUTSCHRIFT";"Rechnung 77";"Süd AG";"DE33";"XX";"200,00";"EUR";"Umsatz gebucht"`)
    expect(p.rows).toEqual([
      ['2026-12-02', -104590, 'EUR', '', 'LASTSCHRIFT RE 1001 Muster GmbH'],
      ['2026-12-03', 20000, 'EUR', '', 'GUTSCHRIFT Rechnung 77 Süd AG'],
    ])
    expect(p.mapping.columns).toMatchObject({ date: 1, valueDate: 2, amount: 8, currency: 9 })
  })
  it('the Netherlands, with the direction in its own column', () => {
    const p = read(`
      "Datum","Naam / Omschrijving","Rekening","Tegenrekening","Code","Af Bij","Bedrag (EUR)","Mutatiesoort","Mededelingen"
      "20261201","Bakker BV","NL01","NL02","BA","Af","45,90","Betaalautomaat","Pas 001"
      "20261202","Klant X","NL01","NL03","OV","Bij","1200,00","Overschrijving","Factuur 88"`)
    expect(p.mapping.columns).toMatchObject({ date: 0, amount: 6, direction: 5 })
    expect(p.rows.map((r) => r[1])).toEqual([-4590, 120000])
  })
  it('United Kingdom, with paid out and paid in', () => {
    const p = read(`
      Date,Type,Description,Paid out,Paid in,Balance
      01 Dec 2026,DD,Water Co,£45.00,,"£1,955.00"
      02 Dec 2026,CR,Client A,,"£1,234.56","£3,189.56"
      03 Dec 2026,DD,Rent,"£1,000.00",,"£2,189.56"
      04 Dec 2026,CR,Client B,,£10.44,"£2,200.00"`)
    expect(p.rows.map((r) => r.slice(0, 3))).toEqual([
      ['2026-12-01', -4500, 'GBP'], ['2026-12-02', 123456, 'GBP'], ['2026-12-03', -100000, 'GBP'], ['2026-12-04', 1044, 'GBP'],
    ])
    expect(p.ids).toContain('balance-good')
  })
  it('India', () => {
    const p = read(`
      Txn Date,Value Date,Description,Ref No./Cheque No.,Debit,Credit,Balance
      1 Dec 2026,1 Dec 2026,TO TRANSFER,TRF 001122,"1,23,456.78",,"5,00,000.00"
      2 Dec 2026,2 Dec 2026,BY CLEARING,TRF 001123,,"2,000.00","5,02,000.00"`)
    expect(p.mapping.columns).toMatchObject({ date: 0, valueDate: 1, reference: 3, debit: 4, credit: 5, balance: 6 })
    expect(p.rows.map((r) => r[1])).toEqual([-12345678, 200000])
  })
  it('Türkiye', () => {
    const p = read(`
      Tarih;Açıklama;Tutar;Bakiye;Dekont No
      01.12.2026;Havale GİDEN;-1.234,56 TL;8.765,44 TL;000123
      15.12.2026;EFT gelen;500,00 TL;9.265,44 TL;000124`)
    expect(p.mapping.columns).toMatchObject({ date: 0, amount: 2, balance: 3, reference: 4 })
    expect(p.rows).toEqual([
      ['2026-12-01', -123456, 'TRY', '000123', 'Havale GİDEN'], ['2026-12-15', 50000, 'TRY', '000124', 'EFT gelen'],
    ])
  })
  it('Japan', () => {
    const p = read(`
      日付,摘要,お支払金額,お預り金額,差引残高
      2026/12/01,電気料金,"5,400",,"94,600"
      2026/12/03,振込 ヤマダ,,"20,000","114,600"`, { decimal: '.' })
    expect(p.mapping.columns).toMatchObject({ date: 0, debit: 2, credit: 3, balance: 4 })
    expect(p.rows.map((r) => r[1])).toEqual([-540000, 2000000])
  })
  it('a ledger with totals and repeated headings', () => {
    const p = read(`
      Posting date;Document no.;Account name;Debit;Credit
      01.12.2026;INV-1;Alpha;100,00;
      02.12.2026;INV-2;Beta;;40,50
      Posting date;Document no.;Account name;Debit;Credit
      20.12.2026;INV-3;Gamma;1.000,00;
      Total;;;1.100,00;40,50`)
    expect(p.rows.map((r) => r[1])).toEqual([-10000, 4050, -100000])
    expect(p.skipped).toMatchObject({ heading: [1, 4], total: [6] })
    expect(p.ids).not.toContain('total-differs')
  })
  it('a file without headings', () => {
    const p = read(`
      2026-12-01,ACME LTD PAYMENT,INV-1001,-250.00,750.00
      2026-12-02,BETA LTD PAYMENT,INV-1002,-50.00,700.00
      2026-12-03,GAMMA REFUND,INV-1003,25.50,725.50
      2026-12-04,DELTA LTD PAYMENT,INV-1004,-25.50,700.00
      2026-12-05,OMEGA LTD PAYMENT,INV-1005,-100.00,600.00`)
    expect(p.mapping.header).toBe(-1)
    expect(p.mapping.columns).toMatchObject({ date: 0, reference: 2, amount: 3, balance: 4 })
    expect(p.mapping.text).toEqual([1])
    expect(p.entries).toHaveLength(5)
  })
})

describe('what a file leaves open is asked, not guessed', () => {
  it('asks which number is the day', () => {
    const p = read(`
      Date,Text,Amount
      03/12/2026,a,1.50
      04/12/2026,b,2.50
      05/12/2026,c,3.50`)
    expect(p.questions).toEqual([{ id: 'dayOrder', sample: '03/12/2026', hint: 'dmy' }])
  })
  it('asks what 1,234 means', () => {
    const p = read(`
      Date,Text,Amount
      2026-12-03,a,"1,234"
      2026-12-04,b,"5,678"`)
    expect(p.questions).toEqual([{ id: 'decimal', sample: '1,234', hint: null }])
  })
  it('spots days and months swapped by a spreadsheet', () => {
    const d = (m: number, day: number) => ({ day: dayOf(2026, m, day)! })
    const book: Workbook = {
      format: 'xlsx', notes: [],
      sheets: [{ name: 'S', rows: [['Date', 'Amount'], [d(3, 4), 1], [d(5, 4), 2], [d(12, 4), 3], ['13/04/2026', 4], ['14/04/2026', 5], ['30/04/2026', 6]] }],
    }
    const p = read(book)
    expect(p.questions).toEqual([{ id: 'swapped', sample: '2026-03-04', hint: 'yes' }])
    expect(read(book, { swapDays: true }).rows.map((r) => r[0])).toEqual(['2026-04-03', '2026-04-05', '2026-04-12', '2026-04-13', '2026-04-14', '2026-04-30'])
  })
})

describe('checks', () => {
  const statement = (rows: string[]) => read(['Date,Reference,Description,Amount,Balance', ...rows].join('\n'))
  it('finds the row where the running balance breaks', () => {
    const p = statement(['2026-12-01,A1,x,100.00,1100.00', '2026-12-02,A2,y,-50.00,1050.00', '2026-12-04,A4,z,10.00,1080.00', '2026-12-05,A5,q,5.00,1085.00'])
    const f = p.findings.find((x) => x.id === 'balance-break')!
    expect(f.rows).toEqual([4])
    expect(f.detail).toContain('a gap of 20.00')
  })
  it('accepts a balance that runs from newest to oldest', () => {
    const p = statement(['2026-12-05,A5,q,5.00,1085.00', '2026-12-04,A4,z,30.00,1080.00', '2026-12-02,A2,y,-50.00,1050.00', '2026-12-01,A1,x,100.00,1100.00'])
    expect(p.ids).toContain('balance-good')
  })
  it('finds repeated rows and double payments', () => {
    const p = statement(['2026-12-01,INV-100,x,100.00,', '2026-12-01,INV-100,x,100.00,', '2026-12-02,INV-200,y,-50.00,', '2026-12-09,INV-200,y again,-50.00,'])
    expect(p.findings.find((x) => x.id === 'repeated')!.rows).toEqual([2, 3])
    expect(p.findings.find((x) => x.id === 'double')!.rows).toEqual([4, 5])
  })
  it('finds holes in a series, odd dates and giant amounts', () => {
    const rows = Array.from({ length: 40 }, (_, i) => `2026-12-${String((i % 20) + 1).padStart(2, '0')},INV-${1000 + i + (i > 20 ? 1 : 0)},x${i},${100 + i * 7}.25,`)
    rows[5] = rows[5].replace('2026', '2062')
    rows[6] = rows[6].replace(/,\d+\.25/, ',9000000.25')
    const p = statement(rows)
    expect(p.findings.find((x) => x.id === 'series')!.detail).toContain('INV-1021')
    expect(p.findings.find((x) => x.id === 'date-far')!.rows).toEqual([7])
    expect(p.findings.find((x) => x.id === 'size')!.rows).toEqual([8])
  })
  it('reports unreadable cells and never drops a row in silence', () => {
    const p = statement(['2026-12-01,A1,x,12.34.56,', '32/12/2026,A2,y,-50.00,', ',A3,z,1.00,', '2026-12-04,A4,w,0.00,', '2026-12-05,A5,v,,', '2026-12-06,A6,u,3.00,'])
    expect(p.ids).toEqual(expect.arrayContaining(['amount-unreadable', 'date-unreadable', 'date-missing', 'left-out']))
    const lost = Object.values(p.skipped).flat().length
    expect(p.entries.length + lost).toBe(7)
  })
  it('compares the totals written in the file', () => {
    const p = statement(['2026-12-01,A1,x,100.00,', '2026-12-02,A2,y,50.00,', ',,Total,175.00,'])
    expect(p.findings.find((x) => x.id === 'total-differs')!.detail).toContain('150.00')
  })
  it('checks a bank file against its own balances', () => {
    const file = (amount: string) => `:20:X\n:25:1\n:60F:C261201EUR100,00\n:61:2612011201C${amount}NTRFA1\n:62F:C261202EUR150,00\n-`
    expect(read(file('50,00')).ids).toContain('closing-good')
    expect(read(file('40,00')).ids).toContain('closing-differs')
  })
  it('warns when long numbers have lost digits', () => {
    expect(statement(['2026-12-01,1.23457E+17,x,100.00,', '2026-12-02,1.23457E+17,y,50.00,']).ids).toContain('digits-lost')
  })
})
