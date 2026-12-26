import { unzipSync, strFromU8 } from 'fflate'
import { describe, expect, it } from 'vitest'
import { readXlsx } from '../src/core/xlsx-read'
import { sheetNames, writeXlsx } from '../src/core/xlsx-write'
import { apply } from '../src/match/decide'
import { explainOpen, period } from '../src/match/explain'
import { SAMPLES } from '../src/sample'
import { labelsFor, Session } from '../src/session'
import { parseSetup, USUAL } from '../src/setup'

const bytes = (s: string) => new TextEncoder().encode(s.trim().replace(/^ +/gm, ''))
async function sample(): Promise<Session> {
  const s = new Session()
  for (const [i, f] of SAMPLES.entries()) await s.open(i as 0 | 1, f.name, f.make())
  return s
}

describe('writing spreadsheets', () => {
  it('gives back what went in, whatever the text', () => {
    const texts = ['=1+1', '+49 30', '@x', '-5', ' space ', 'a\nb', '<b>&"\'', '_x0041_', 'Ünïcödé 日本 🙂', 'bad\u0001\ud800x']
    const book = readXlsx(writeXlsx([{ name: 'S', widths: [10, 10], rows: texts.map((value, i) => [{ value }, { value: i / 100, style: { format: '0.00' } }]) }]))
    expect(book.sheets[0].rows.map((r) => r[0])).toEqual([...texts.slice(0, 9), 'badx'])
    expect(book.sheets[0].rows.map((r) => r[1])).toEqual(texts.map((_, i) => i / 100))
  })
  it('never writes text as a formula', () => {
    const files = unzipSync(writeXlsx([{ name: 'S', widths: [10], rows: [[{ value: '=HYPERLINK("http://x")' }]] }]))
    expect(strFromU8(files['xl/worksheets/sheet1.xml'])).not.toContain('<f>')
  })
  it('makes sheet names valid and different', () => {
    expect(sheetNames(['a/b:c', 'A b c', 'x'.repeat(40), 'x'.repeat(41)])).toEqual(['a b c', 'A b c (2)', 'x'.repeat(31), `${'x'.repeat(27)} (2)`])
  })
})

describe('the sample files', () => {
  it('show every kind of trouble', async () => {
    const s = await sample()
    const c = s.compare(USUAL, [])
    const kinds = (status: string) => c.base.groups.filter((g) => g.status === status).map((g) => g.rule)
    expect(new Set(kinds('matched'))).toEqual(new Set(['reference', 'amount', 'group-reference', 'group-day']))
    expect(kinds('review').sort()).toEqual(['difference', 'digits', 'group-sum', 'offset'])
    expect(c.base.onlyA.map((o) => o.kind).sort()).toEqual(['charge', 'charge', 'none'])
    expect(c.base.onlyB.map((o) => explainOpen(o, c.b, period(c.a)).slice(0, 14))).toEqual(['Repeats row 21', 'Close to where'])
  })
})

describe('the report', () => {
  it('closes the bridge between the totals and lists every row once', async () => {
    const s = await sample()
    const c = s.compare(USUAL, [])
    const decisions = c.base.groups.filter((g) => g.status === 'review').slice(0, 2).map((group, i) => ({ kind: i ? 'undo' as const : 'accept' as const, group }))
    const book = readXlsx(s.report(decisions))
    expect(book.sheets.map((x) => x.name)).toEqual(['Summary', 'Matched', 'To review', 'Only in Bank statement November', 'Only in Cash book November', 'Checks', 'Settings'])
    const value = (label: string) => book.sheets[0].rows.find((r) => r[0] === label)?.[1]
    expect(value('Adds up')).toBe('Yes')
    expect(value('Total of Bank statement November')).toBe(15959.37)
    expect(value('Total of Cash book November')).toBe(16814.4)
    const rows = (sheet: number, column: number) => book.sheets[sheet].rows.slice(1).map((r) => r[column]).filter((v) => typeof v === 'number')
    expect([...rows(1, 1), ...rows(2, 1), ...rows(3, 0)].length).toBe(c.a.length)
    expect(new Set([...rows(1, 6), ...rows(2, 6), ...rows(4, 0)]).size).toBe(c.b.length)
    const r = apply(c.base, decisions)
    expect(rows(3, 0).length).toBe(r.onlyA.length)
  })
  it('writes a clean copy of one file', async () => {
    const s = new Session()
    await s.open(0, 'a.csv', bytes(`
      Datum;Betrag;Text
      31.12.2026;-1.234,50 €;=cmd
      30.12.2026;7,00 €;ok`))
    const book = readXlsx(s.clean(0))
    expect(book.sheets[0].rows[1]).toEqual([2, { day: 20818 }, null, '=cmd', -1234.5, 'EUR'])
  })
})

describe('a saved setup', () => {
  const november = `
    Info;;;;
    Buchungstag;Soll;Haben;Text;Beleg
    03.11.2026;1.234;;Miete;77
    04.11.2026;;5.678;Kunde;78`
  const december = `
    Beleg;Text;Buchungstag;Haben;Soll;Neu
    90;Kunde;03.12.2026;9.876;;x
    91;Miete;04.12.2026;;1.234;x`
  it('reads next month the same way, even when the columns moved', async () => {
    const s = new Session()
    const v = await s.open(0, 'nov.csv', bytes(november))
    expect(v.questions.map((q) => q.id)).toEqual(['dayOrder', 'decimal'])
    s.adjust(0, { decimal: ',' })
    expect(s.adjust(0, { dayOrder: 'dmy' }).totals).toEqual([{ currency: '', sum: 444400, count: 2 }])
    const saved = s.saveSetup({ ...USUAL, days: 9 })
    expect(saved).not.toContain('Miete')
    const next = new Session()
    expect(next.useSetup(saved)?.rules.days).toBe(9)
    const w = await next.open(0, 'dec.csv', bytes(december))
    expect(w).toMatchObject({ recalled: true, questions: [], mapping: { columns: { date: 2, debit: 4, credit: 3, reference: 0 }, text: [1], dayOrder: 'dmy', decimal: ',' } })
  })
  it('remembers headings over two rows, fees and status', async () => {
    const rows = ';;Out;In;;;\n01.12.2026;a;;100,00;1,00;Paid;99,00\n02.12.2026;b;40,00;;0,00;Paid;59,00\n03.12.2026;c;;5,00;0,50;Paid;63,50'
    const s = new Session()
    const v = await s.open(0, 'nov.csv', bytes(`Datum;Text;Cash;;Fee;Status;Balance\n${rows}`))
    expect(v.mapping).toMatchObject({ header: 1, columns: { date: 0, debit: 2, credit: 3, fee: 4, status: 5, balance: 6 }, text: [1] })
    expect(v.totals[0].sum).toBe(6350)
    const next = new Session()
    next.useSetup(s.saveSetup(USUAL))
    const w = await next.open(0, 'dec.csv', bytes(`Account 7;;;;;;\nDatum;Text;Cash;;Fee;Status;Balance\n${rows}`))
    expect(w).toMatchObject({ recalled: true, mapping: { header: 2, columns: { date: 0, debit: 2, credit: 3, fee: 4, status: 5, balance: 6 } } })
  })
  it('steps aside when the file has other columns', async () => {
    const s = new Session()
    await s.open(0, 'nov.csv', bytes(november))
    const next = new Session()
    next.useSetup(s.saveSetup(USUAL))
    expect((await next.open(0, 'x.csv', bytes('Date,Amount\n2026-12-01,5.00\n2026-12-02,6.00'))).recalled).toBe(false)
  })
  it('is not trusted', () => {
    for (const bad of ['', '[]', '{}', '{"setup":1}', '{"setup":1,"files":[{}],"rules":{}}', '{"setup":1,"files":[{"sheet":"","columns":{"date":["x",-1]},"text":[]}],"rules":{}}']) expect(parseSetup(bad)).toBeNull()
    expect(parseSetup('{"setup":1,"files":[],"rules":{"days":1e9,"percent":"x","signs":"__proto__"}}')?.rules).toEqual(USUAL)
  })
})

describe('changing how a file is read', () => {
  it('starts over for another heading row and asks again for another column', async () => {
    const s = new Session()
    await s.open(0, 'a.csv', bytes('Date,Amount,Fee\n2026-12-01,"5.00","1,234"\n2026-12-02,"6.00","2,345"'))
    const v = s.adjust(0, { columns: { date: 0, amount: 2 } })
    expect(v.questions.map((q) => q.id)).toEqual(['decimal'])
    expect(s.adjust(0, { header: -1 }).mapping.header).toBe(-1)
  })
  it('names files that share a name', () => {
    expect(labelsFor('December.csv', 'December.xlsx')).toEqual(['December (1)', 'December (2)'])
  })
  it('explains an empty file', async () => {
    await expect(new Session().open(0, 'a.csv', bytes(''))).rejects.toThrow(/empty/)
  })
})
