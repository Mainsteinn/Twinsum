import { decimalEvidence, parseAmount } from './decimal'
import { dayOf } from './dates'
import { cut } from './limits'
import { FileProblem } from './problem'
import type { Balance, Row, Sheet, Statement, Workbook } from './types'
import { all, attribute, textAt, tree, unescapeXml, type Node } from './xml'

/** Every bank format is turned into this one table, so the rest of the program treats it like any other sheet. */
export const BANK_HEADER = ['Date', 'Value date', 'Amount', 'Currency', 'Reference', 'Description']

interface Line {
  booked: number | null
  value: number | null
  amount: number
  currency: string
  reference: string
  description: string
}

function toSheet(name: string, statement: Statement, entries: Line[]): Sheet {
  const cell = (day: number | null) => (day === null ? null : { day })
  const rows: Row[] = entries.map((e) => [cell(e.booked ?? e.value), cell(e.value), e.amount, e.currency, cut(e.reference), cut(e.description)])
  return { name, rows: [[...BANK_HEADER], ...rows], statement }
}

const words = (...parts: string[]) => [...new Set(parts.map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean))].join(' ')

/** "1234,56" or "1234.56" as a number. These formats have no thousands separator, though a few banks add one. */
function money(text: string): number {
  const proof = decimalEvidence(text)
  const a = parseAmount(text, proof === 'dot' ? '.' : proof === 'comma' || text.includes(',') ? ',' : '.')
  if (!a) throw new FileProblem(`The amount "${text.slice(0, 30)}" in this bank file cannot be read. Download the statement again from your bank.`)
  return Number(`${a.negative ? '-' : ''}${a.digits}e-${a.decimals}`)
}

// ---- CAMT.052, .053 and .054 (ISO 20022)

function isoDay(text: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(text)
  return m && dayOf(+m[1], +m[2], +m[3])
}

const signed = (node: Node): number => {
  const amount = money(textAt(node, 'Amt'))
  return textAt(node, 'CdtDbtInd') === 'DBIT' ? -amount : amount
}

export function readCamt(xml: string): Workbook {
  const statements = all(tree(xml), 'Document').flatMap((d) => d.children).flatMap((m) =>
    m.children.filter((c) => c.name === 'Stmt' || c.name === 'Rpt' || c.name === 'Ntfctn'))
  if (!statements.length) throw new FileProblem('This bank file holds no statement. Download it again as CAMT.053, or as CSV.')
  const notes: string[] = []
  const sheets = statements.map((s) => {
    const account = textAt(s, 'Acct/Id/IBAN', 'Acct/Id/Othr/Id')
    const balance = (...codes: string[]): Balance | null => {
      for (const code of codes) {
        const node = all(s, 'Bal').find((b) => textAt(b, 'Tp/CdOrPrtry/Cd') === code)
        if (node) return { amount: signed(node), day: isoDay(textAt(node, 'Dt/Dt', 'Dt/DtTm')) }
      }
      return null
    }
    const entries: Line[] = []
    let pending = 0
    for (const n of all(s, 'Ntry')) {
      if (/PDNG|INFO/.test(textAt(n, 'Sts/Cd', 'Sts'))) {
        pending++
        continue
      }
      const details = all(n, 'NtryDtls/TxDtls')
      const references = details.flatMap((d) => [
        ...['Refs/EndToEndId', 'Refs/InstrId', 'Refs/ChqNb', 'RmtInf/Strd/CdtrRefInf/Ref'].map((p) => textAt(d, p)),
        ...all(d, 'RmtInf/Strd/RfrdDocInf/Nb').map((x) => x.text),
      ]).filter((r) => !/^NOT ?PROVIDED$/i.test(r))
      const credit = textAt(n, 'CdtDbtInd') !== 'DBIT'
      const party = credit ? 'Dbtr' : 'Cdtr'
      entries.push({
        booked: isoDay(textAt(n, 'BookgDt/Dt', 'BookgDt/DtTm')),
        value: isoDay(textAt(n, 'ValDt/Dt', 'ValDt/DtTm')),
        amount: signed(n),
        currency: attribute(all(n, 'Amt')[0]?.attributes ?? '', 'Ccy') ?? '',
        reference: words(...references) || textAt(n, 'NtryRef', 'AcctSvcrRef'),
        description: words(
          ...details.flatMap((d) => [
            textAt(d, `RltdPties/${party}/Nm`, `RltdPties/${party}/Pty/Nm`),
            ...all(d, 'RmtInf/Ustrd').map((u) => u.text),
            textAt(d, 'AddtlTxInf'),
          ]),
          textAt(n, 'AddtlNtryInf'),
        ),
      })
    }
    if (pending) notes.push(`${pending} pending entries were left out because the bank has not booked them yet`)
    const currency = textAt(s, 'Acct/Ccy') || attribute(all(s, 'Bal/Amt')[0]?.attributes ?? '', 'Ccy') || entries[0]?.currency || ''
    return toSheet(account || 'Statement', { account, currency, opening: balance('OPBD', 'PRCD'), closing: balance('CLBD') }, entries)
  })
  return { format: 'camt', sheets: joinPages(sheets), notes }
}

/** Statements of one account that follow each other, balance to balance, become one. */
function joinPages(sheets: Sheet[]): Sheet[] {
  const joined: Sheet[] = []
  for (const sheet of sheets) {
    const last = joined[joined.length - 1]
    const a = last?.statement
    const b = sheet.statement!
    if (a && a.account === b.account && a.currency === b.currency && a.closing && b.opening && a.closing.amount === b.opening.amount) {
      last.rows.push(...sheet.rows.slice(1))
      a.closing = b.closing
    } else joined.push(sheet)
  }
  return joined
}

// ---- MT940 and MT942 (SWIFT)

function swiftDay(text: string): number | null {
  const m = /^(\d{2})(\d{2})(\d{2})$/.exec(text)
  return m && dayOf((+m[1] < 80 ? 2000 : 1900) + +m[1], +m[2], +m[3])
}

export function readMt940(text: string): Workbook {
  const fields: { tag: string; value: string }[] = []
  for (const line of text.split(/\r\n|\r|\n/)) {
    const start = /^(?:\{.*\{4:)?:(\d{2}[A-Z]?):(.*)$/.exec(line)
    if (start) fields.push({ tag: start[1], value: start[2] })
    else if (fields.length && !/^(-\}?|\{.*|-\}.*)$/.test(line.trim())) fields[fields.length - 1].value += `\n${line}`
  }
  const sheets: Sheet[] = []
  let statement: Statement | null = null
  let entries: Line[] = []
  const finish = () => {
    if (statement) sheets.push(toSheet(statement.account || 'Statement', statement, entries))
    statement = null
    entries = []
  }
  const begin = (): Statement => (statement ??= { account: '', currency: '', opening: null, closing: null })
  const balance = (value: string) => {
    const m = /^(R?[CD])(\d{6})([A-Z]{3})([\d,.]+)/.exec(value.trim())
    if (!m) return null
    begin().currency ||= m[3]
    return { amount: m[1].endsWith('D') ? -money(m[4]) : money(m[4]), day: swiftDay(m[2]) }
  }
  for (const { tag, value } of fields) {
    if (tag === '20') finish()
    else if (tag.startsWith('25')) begin().account = value.trim().split('\n')[0]
    else if (tag === '60F' || tag === '60M') begin().opening ??= balance(value)
    else if (tag === '62F' || tag === '62M') begin().closing = balance(value)
    else if (tag === '61') {
      const m = /^(\d{6})(\d{4})?(R?[CD])([A-Z])?(\d[\d,.]*)([A-Z][A-Z0-9]{3})?([^/\n]*(?:\/(?!\/)[^/\n]*)*)(?:\/\/([^\n]*))?(?:\n([\s\S]*))?$/.exec(value.trim())
      if (!m) throw new FileProblem(`A line of this MT940 file cannot be read: "${value.slice(0, 40)}". Download the statement again from your bank.`)
      const day = swiftDay(m[1])
      const amount = money(m[5])
      entries.push({
        booked: bookingDay(day, m[2]),
        value: day,
        // RC and RD take back an earlier credit or debit, so they move money the other way.
        amount: m[3] === 'D' || m[3] === 'RC' ? -amount : amount,
        currency: begin().currency,
        reference: words(...[m[7], m[8] ?? ''].filter((r) => r && !/^NONREF$/i.test(r.trim()))),
        description: words(m[9] ?? ''),
      })
    } else if (tag === '86' && entries.length && statement) {
      const last = entries[entries.length - 1]
      last.description = words(last.description, purpose(value))
    }
  }
  finish()
  if (!sheets.length) throw new FileProblem('This MT940 file holds no statement. Download it again from your bank.')
  return { format: 'mt940', sheets: joinPages(sheets), notes: [] }
}

/** The booking day has no year of its own, so it takes the year that puts it closest to the value day. */
function bookingDay(value: number | null, monthDay: string | undefined): number | null {
  if (value === null || !monthDay) return value
  const year = new Date(value * 86_400_000).getUTCFullYear()
  const options = [year - 1, year, year + 1].map((y) => dayOf(y, +monthDay.slice(0, 2), +monthDay.slice(2))).filter((d) => d !== null)
  return options.length ? options.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a)) : value
}

/** The free text of a line, without the codes that German and Dutch banks weave into it. */
function purpose(value: string): string {
  const flat = value.replace(/\n/g, '')
  if (/^\d{3}\?\d{2}/.test(flat)) {
    // ?20 to ?29 and ?60 to ?63 hold one text cut into pieces. The others are separate fields.
    return flat.slice(3).replace(/\?(\d{2})((?:EREF|KREF|MREF|CRED|DEBT|SVWZ|ABWA|ABWE|IBAN|BIC|COAM|OAMT)\+)?/g,
      (_, n: string, code?: string) => (!code && /^(2[1-9]|6[1-3]|33)$/.test(n) ? '' : ' '))
  }
  if (/^\/[A-Z]{3,4}\//.test(flat)) return flat.replace(/\/[A-Z]{3,5}\//g, ' ').replace(/\//g, ' ')
  return value.replace(/\n/g, ' ')
}

// ---- OFX, QFX and QBO

export function readOfx(text: string): Workbook {
  // Version 1 leaves out most closing tags, so fields are read up to the next tag or line end.
  const field = (block: string, name: string) =>
    unescapeXml(new RegExp(`<${name}>([^<\\r\\n]*)`, 'i').exec(block)?.[1] ?? '').trim()
  const day = (s: string) => (/^\d{8}/.test(s) ? dayOf(+s.slice(0, 4), +s.slice(4, 6), +s.slice(6, 8)) : null)
  const sheets: Sheet[] = []
  for (const [block] of text.matchAll(/<(STMTRS|CCSTMTRS)>[\s\S]*?(?:<\/\1>|$)/gi)) {
    const currency = field(block, 'CURDEF')
    const account = field(block, 'ACCTID')
    const entries: Line[] = []
    for (const [t] of block.matchAll(/<STMTTRN>[\s\S]*?(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>|$)/gi)) {
      entries.push({
        booked: day(field(t, 'DTPOSTED')),
        value: day(field(t, 'DTAVAIL')) ?? day(field(t, 'DTUSER')),
        amount: money(field(t, 'TRNAMT')),
        currency: field(t, 'CURSYM') || currency,
        reference: words(field(t, 'CHECKNUM'), field(t, 'REFNUM')) || field(t, 'FITID'),
        description: words(field(t, 'NAME'), field(t, 'MEMO')),
      })
    }
    const ledger = /<LEDGERBAL>[\s\S]*?(?=<\/LEDGERBAL>|<AVAILBAL>|$)/i.exec(block)?.[0] ?? ''
    const amount = field(ledger, 'BALAMT')
    const closing = amount ? { amount: money(amount), day: day(field(ledger, 'DTASOF')) } : null
    sheets.push(toSheet(account || 'Statement', { account, currency, opening: null, closing }, entries))
  }
  if (!sheets.length) throw new FileProblem('This OFX file holds no bank or card statement. Download it again from your bank.')
  return { format: 'ofx', sheets, notes: [] }
}
