import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { FileProblem } from '../src/core/problem'
import { sampleBook } from '../src/sample'
import { Session } from '../src/session'
import { USUAL } from '../src/setup'
import { CAMT, EXCEL_2003, MT940, OFX, WEB } from './fixtures/files'
import { random } from './world'

const CSV = 'Date;Text;Debit;Credit;Balance\n01.12.2026;"Rent; ""North""";900,00;;100,00\n02.12.2026;Sales;;1.250,50;1.350,50\nTotal;;900,00;1.250,50;'

/** Cuts, doubles, swaps and overwrites pieces of a file, the way broken transfers and hostile hands do. */
function damage(text: string, roll: () => number): string {
  const at = () => Math.floor(roll() * text.length)
  const NASTY = ['\0', '"', '<', '>', '&#0;', '\uD800', '9'.repeat(40), '-', '1e308', ',', ';', '\n', '<!DOCTYPE x [', ']]>', '=1+1', 'NaN', '99999999', "'", ' '.repeat(50), '\u202e']
  for (let n = 1 + Math.floor(roll() * 6); n > 0; n--) {
    const [i, j] = [at(), at()].sort((x, y) => x - y)
    const near = Math.min(j, i + 1 + Math.floor(roll() * 60))
    const way = roll()
    if (way < 0.1) text = text.slice(0, i)
    else if (way < 0.4) text = text.slice(0, i) + text.slice(near)
    else if (way < 0.6) text = text.slice(0, j) + text.slice(i, near) + text.slice(j)
    else text = text.slice(0, i) + NASTY[Math.floor(roll() * NASTY.length)] + text.slice(roll() < 0.5 ? i : near)
    if (!text) return ' '
  }
  return text
}

/** Opens the file and compares it with itself. Only problems that are explained to the person may stop that. */
async function survives(name: string, bytes: Uint8Array): Promise<boolean> {
  const s = new Session()
  try {
    await s.open(0, name, bytes)
    await s.open(1, name, bytes)
    const c = s.compare(USUAL, [])
    s.report(c.base.groups.map((group) => ({ kind: 'accept', group })))
    return true
  } catch (e) {
    if (e instanceof FileProblem) return false
    throw e
  }
}

describe('a damaged file', () => {
  it.each(Object.entries({ CSV, CAMT, MT940, OFX, WEB, EXCEL_2003 }))('is read or explained, never a fault: %s', async (name, text) => {
    const roll = random(name.length)
    let read = 0
    for (let i = 0; i < 150; i++) if (await survives(name, strToU8(damage(text, roll)))) read++
    expect(read).toBeGreaterThan(10)
  })
  it('is read or explained, never a fault: Excel', async () => {
    const roll = random(9)
    const parts = Object.entries(unzipSync(sampleBook()))
    let read = 0
    for (let i = 0; i < 120; i++) {
      const hit = Math.floor(roll() * parts.length)
      const file = zipSync(Object.fromEntries(parts.map(([name, bytes], k) => [name, k === hit ? strToU8(damage(strFromU8(bytes), roll)) : bytes])), { level: 0 })
      if (roll() < 0.2) file[Math.floor(roll() * file.length)] ^= 255
      if (await survives('book.xlsx', file)) read++
    }
    expect(read).toBeGreaterThan(10)
  })
})

describe('a hostile file', () => {
  const sheet = (body: string) => {
    const parts = unzipSync(sampleBook())
    parts['xl/worksheets/sheet1.xml'] = strToU8(`<worksheet><sheetData>${body}</sheetData></worksheet>`)
    return zipSync(parts, { level: 1 })
  }
  const quick = async (name: string, bytes: Uint8Array) => {
    const start = performance.now()
    await survives(name, bytes)
    expect(performance.now() - start).toBeLessThan(3000)
  }
  it('cannot reach far columns to fill the memory', async () => {
    await quick('far.xlsx', sheet('<row r="1"><c r="ZZZZZZZ1"><v>1</v></c><c r="1"><v>1</v></c></row>'))
    await quick('wide.xlsx', sheet('<row><c r="XFD1"><v>1</v></c></row>'.repeat(20_000)))
    await quick('far.xls', strToU8(EXCEL_2003.replace('ss:Index="3"', 'ss:Index="999999999999"')))
    await quick('far.html', strToU8(WEB.replace('<th>Amount', '<th colspan="999999999">Amount<th>B')))
  })
  it('cannot stall the reader', async () => {
    const many = 300_000
    await quick('open.xml', strToU8(`<?xml version="1.0"?><x xmlns="camt.053">${'<a>'.repeat(many)}${'</b>'.repeat(many)}`))
    await quick('marks.html', strToU8(`<html>${'<!x>'.repeat(many)}`))
    await quick('quotes.csv', strToU8(`Date,Text,Amount\n2026-01-02,"${'""'.repeat(many)}`))
    await quick('fields.sta', strToU8(`:20:A\n:25:B\n:60F:C260101EUR1,00\n:61:260102C1,00NTRF${'/x'.repeat(many)}\n:62F:C260102EUR2,00`))
    await quick('tags.ofx', strToU8(`<OFX>${'<STMTRS>'.repeat(many / 3)}`))
  })
  it('cannot stall the reading of dates, amounts and words', async () => {
    for (const piece of ['1', '1,', '1.', ' ', '- ', '1/', 'a', 'a ', 'INV-', 'a1', '(', '$', '1 000 ', '\u00a0', 'é', '日'])
      await quick('long.csv', strToU8(`Date,Reference,Text,Amount\n${Array.from({ length: 40 }, (_, i) => `2026-01-0${1 + (i % 9)},${`"${piece.repeat(3000)}"`},"${piece.repeat(3000)}",${i}.50`).join('\n')}\n"${piece.repeat(3000)}",,x,1.00\n2026-01-02,,x,"${piece.repeat(3000)}"`))
  })
})
