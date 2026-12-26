import { strToU8 } from 'fflate'
import { dayOf, isoOf, toSerial } from './core/dates'
import { toPlain } from './core/decimal'
import { writeXlsx, type WriteCell } from './core/xlsx-write'

/** Two made-up files about one month of a small furniture maker, with the kinds of trouble that real months have. */

/** Bank: day, amount in cents, reference, payer or payee, message. */
type BankLine = [day: number, cents: number, reference: string, party: string, message: string]
/** Cash book: day, voucher, name, memo, amount in cents. */
type BookLine = [day: number, voucher: string, name: string, memo: string, cents: number]

const bank: BankLine[] = []
const book: BookLine[] = []

function both(bookDay: number, bankDay: number, cents: number, voucher: string, name: string, memo: string, party = name.toUpperCase(), message = ''): void {
  book.push([bookDay, voucher, name, memo, cents])
  bank.push([bankDay, cents, '', party, message])
}

function fill(): void {
  if (bank.length) return
  // Customers who name the invoice they pay.
  both(2, 3, 128450, 'R-2201', 'Rossi Interni', 'Invoice INV-1184', 'ROSSI INTERNI SRL', 'Fattura INV-1184')
  both(4, 4, 76200, 'R-2203', 'Atelier Moreau', 'Invoice INV-1187', 'ATELIER MOREAU', 'FACTURE 1187')
  both(9, 10, 214000, 'R-2208', 'Hotel Marisol', 'Invoice INV-1190', 'HOTEL MARISOL SA', 'inv 1190')
  both(12, 12, 58990, 'R-2211', 'Studio Kaneko', 'Invoice INV-1192', 'STUDIO KANEKO', 'INV1192 THANK YOU')
  both(17, 19, 343275, 'R-2216', 'Brandt Architekten', 'Invoice INV-1195', 'BRANDT ARCHITEKTEN GMBH', 'RE 1195 VOM 02.11.')
  both(20, 20, 91500, 'R-2219', 'Rossi Interni', 'Invoice INV-1198', 'ROSSI INTERNI SRL', 'Fattura INV-1198')
  both(24, 25, 167340, 'R-2223', 'Casa Oliveira', 'Invoice INV-1201', 'CASA OLIVEIRA LDA', 'PAG FATURA 1201')
  // One transfer for three invoices.
  book.push([5, 'R-2204', 'Lindqvist Living', 'Invoice INV-1179', 84050], [5, 'R-2205', 'Lindqvist Living', 'Invoice INV-1182', 112400], [6, 'R-2206', 'Lindqvist Living', 'Invoice INV-1188', 39925])
  bank.push([6, 236375, '', 'LINDQVIST LIVING AB', 'INV-1179, INV-1182, INV-1188'])
  // Two equal amounts that only the names can tell apart.
  both(11, 13, 24900, 'R-2210', 'Maja Horvat', 'Oak stool', 'HORVAT MAJA', 'stool')
  both(11, 12, 24900, 'R-2209', 'Tom Ferris', 'Oak stool', 'T FERRIS', 'Order oak stool')
  // Card takings: weekdays arrive one by one, weekends as one deposit on Monday.
  const card = [43210, 38805, 51740, 29960, 47415, 88230, 95160, 41020, 36575, 0, 45890, 52335, 79945, 101210, 39480, 44105, 0, 33390, 50625, 92875, 86540, 48215]
  let weekend = 0
  let voucher = 450
  card.forEach((cents, k) => {
    const day = 2 + k
    const weekday = (day - 2) % 7 // The second of November 2026 is a Monday.
    if (cents) book.push([day, `K-${voucher++}`, 'Card sales', 'Shop till', cents])
    if (weekday >= 4) weekend += cents
    else if (cents) bank.push([day + 1, cents, '', 'CARD SETTLEMENT', 'TERMINAL 60881'])
    if (weekday === 6) {
      bank.push([day + 1, weekend, '', 'CARD SETTLEMENT', 'TERMINAL 60881'])
      weekend = 0
    }
  })
  if (weekend) bank.push([24, weekend, '', 'CARD SETTLEMENT', 'TERMINAL 60881'])
  // Money out.
  both(2, 2, -185000, 'P-731', 'Hafen Immobilien', 'Workshop rent', 'HAFEN IMMOBILIEN KG', 'MIETE NOV')
  both(3, 5, -96430, 'P-732', 'Baltic Timber', 'Oak boards', 'BALTIC TIMBER OU', 'ORDER 5521')
  both(6, 6, -8990, 'P-734', 'Vega Telecom', 'Phone and internet', 'VEGA TELECOM', 'DIRECT DEBIT')
  both(10, 11, -21780, 'P-736', 'Nordlicht Energie', 'Electricity', 'NORDLICHT ENERGIE', 'ABSCHLAG 11/2026')
  both(16, 16, -13425, 'P-739', 'Falcon Couriers', 'Deliveries October', 'FALCON COURIERS LTD', 'ACC 77120')
  both(18, 18, -6900, 'P-741', 'Cloud Ledger', 'Software', 'CLOUD LEDGER INC', 'SUBSCRIPTION')
  both(26, 26, -412650, 'P-746', 'Payroll', 'Salaries November', 'SALARIES', 'NOVEMBER')
  both(27, 27, -58215, 'P-747', 'Tax office', 'Payroll tax', 'TAX OFFICE', 'PERIOD 10/2026')
  // One transfer for two supplier bills, without a word about which.
  book.push([12, 'P-737', 'Koval Hardware', 'Hinges', -31260], [13, 'P-738', 'Iron & Oak Tools', 'Saw blades', -17845])
  bank.push([13, -49105, '', 'COLLECTIVE TRANSFER', '2 ORDERS'])
  // Two digits swapped while typing.
  book.push([19, 'P-742', 'Kowalski Transport', 'Freight Gdansk', -153900])
  bank.push([20, -159300, '', 'KOWALSKI TRANSPORT', 'FV 2026/311'])
  // A customer whose bank kept a fee.
  book.push([23, 'R-2222', 'Whitfield & Sons', 'Invoice INV-1200', 100000])
  bank.push([24, 98500, '', 'WHITFIELD AND SONS', 'INV-1200 LESS CHARGES'])
  // Booked twice.
  book.push([9, 'P-735', 'Polar Packaging', 'Boxes', -27360], [9, 'P-735', 'Polar Packaging', 'Boxes', -27360])
  bank.push([9, -27360, '', 'POLAR PACKAGING OY', 'INVOICE 90417'])
  // Booked and taken back.
  book.push([17, 'P-740', 'Osprey Security', 'Alarm service', -11900], [18, 'P-740', 'Osprey Security', 'Alarm service, cancelled', 11900])
  // Not in the cash book yet.
  bank.push([16, 25000, '', 'M OKAFOR', 'DEPOSIT TABLE'], [30, -1250, '', '', 'ACCOUNT FEE NOVEMBER'], [30, 187, '', '', 'CREDIT INTEREST'])
  // Not on the statement yet.
  book.push([30, 'R-2226', 'Hotel Marisol', 'Invoice INV-1203', 129900])
  bank.sort((x, y) => x[0] - y[0])
  book.sort((x, y) => x[0] - y[0])
}

const november = (day: number): number => dayOf(2026, 11, day)!
const OPENING = 1284360

/** The bank statement in the format that banks around the world offer. */
export function sampleStatement(): Uint8Array {
  fill()
  const amount = (cents: number) => `<Amt Ccy="EUR">${toPlain(Math.abs(cents), 2)}</Amt><CdtDbtInd>${cents < 0 ? 'DBIT' : 'CRDT'}</CdtDbtInd>`
  const balance = (code: string, cents: number, day: number) => `<Bal><Tp><CdOrPrtry><Cd>${code}</Cd></CdOrPrtry></Tp>${amount(cents)}<Dt><Dt>${isoOf(november(day))}</Dt></Dt></Bal>`
  const entries = bank.map(([day, cents, , party, message]) => {
    const date = `<Dt>${isoOf(november(day))}</Dt>`
    const who = cents < 0 ? 'Cdtr' : 'Dbtr'
    return `<Ntry>${amount(cents)}<Sts>BOOK</Sts><BookgDt>${date}</BookgDt><ValDt>${date}</ValDt><NtryDtls><TxDtls>` +
      `${party ? `<RltdPties><${who}><Nm>${party}</Nm></${who}></RltdPties>` : ''}<RmtInf><Ustrd>${message}</Ustrd></RmtInf></TxDtls></NtryDtls></Ntry>`
  })
  const closing = bank.reduce((s, l) => s + l[1], OPENING)
  return strToU8(`<?xml version="1.0" encoding="UTF-8"?>\n<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.02"><BkToCstmrStmt><Stmt><Id>2026-11</Id>` +
    `<Acct><Id><Othr><Id>DEMO-ACCOUNT</Id></Othr></Id><Ccy>EUR</Ccy></Acct>${balance('OPBD', OPENING, 1)}${balance('CLBD', closing, 30)}${entries.join('')}</Stmt></BkToCstmrStmt></Document>`)
}

/** The cash book as a spreadsheet, with a title above the table and a total below it. */
export function sampleBook(): Uint8Array {
  fill()
  const cell = (value: string | number): WriteCell => ({ value })
  const money = (cents: number): WriteCell => ({ value: cents / 100, style: { format: '#,##0.00' } })
  const out = (cents: number) => (cents < 0 ? money(-cents) : null)
  const into = (cents: number) => (cents > 0 ? money(cents) : null)
  const total = (sign: 1 | -1) => book.reduce((s, l) => s + Math.max(0, l[4] * sign), 0)
  return writeXlsx([{
    name: 'November',
    widths: [12, 10, 22, 30, 12, 12],
    rows: [
      [{ value: 'Cash book November 2026', style: { bold: true, size: 14 } }],
      [],
      ['Date', 'Voucher', 'Name', 'Memo', 'Paid in', 'Paid out'].map((h) => ({ value: h, style: { bold: true } })),
      ...book.map(([day, voucher, name, memo, cents]) => [
        { value: toSerial(november(day)), style: { format: 'dd/mm/yyyy' } }, cell(voucher), cell(name), cell(memo), into(cents), out(cents),
      ]),
      [cell('Total'), null, null, null, money(total(1)), money(total(-1))],
    ],
  }])
}

export const SAMPLES = [
  { name: 'Bank statement November.xml', make: sampleStatement },
  { name: 'Cash book November.xlsx', make: sampleBook },
] as const
