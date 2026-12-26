import { expect, test as base, type Page, type Request } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { preview } from 'vite'
import { openFile } from '../src/core/load'

/** A page that must stay silent: a blocked request, a warning or an error in the console fails the test. */
const test = base.extend({
  page: async ({ page }, use) => {
    const said: string[] = []
    page.on('console', (m) => said.push(m.text()))
    page.on('pageerror', (e) => said.push(String(e)))
    await page.goto('/')
    await use(page)
    expect(said).toEqual([])
  },
})

const csv = (name: string, text: string) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(text.trim().replace(/^ +/gm, '')) })
const give = (page: Page, sheet: 'First file' | 'Second file', ...files: { name: string; mimeType: string; buffer: Buffer }[]) =>
  page.getByRole('region', { name: sheet }).locator('input').setInputFiles(files)
const counts = (page: Page, ...n: string[]) => expect(page.getByRole('tab').locator('b')).toHaveText(n)
const saved = async (page: Page, button: string) => {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).first().click()])
  return { name: file.suggestedFilename(), bytes: new Uint8Array(await readFile(await file.path())) }
}
const samples = async (page: Page) => {
  await page.getByRole('button', { name: 'Try it with sample files' }).click()
  await page.getByRole('button', { name: 'Compare the two files' }).click()
  await expect(page.getByRole('tab', { name: 'To review' })).toBeVisible()
}

test('compares the sample files, takes decisions and writes the report', async ({ page }) => {
  await samples(page)
  await counts(page, '4', '5', '33', '1')
  await expect(page.getByRole('region', { name: 'Proof in EUR' })).toHaveText(/15,959\.37.*−239\.37.*\+1,025\.40.*\+69\.00.*=16,814\.40/)

  // By keyboard: accept the first, refuse the second, take the refusal back.
  await page.locator('.groups > li').first().focus()
  await page.keyboard.press('a')
  await page.keyboard.press('x')
  await expect(page.getByRole('status').last()).toContainText('2 rows taken apart')
  await counts(page, '2', '7', '34', '1')
  await page.keyboard.press('z')
  await counts(page, '3', '5', '34', '1')
  // One press is one decision, also when the keys come faster than the page draws, when one is held down, and in other shortcuts.
  await page.keyboard.press('x')
  await page.keyboard.press('z')
  await counts(page, '3', '5', '34', '1')
  await page.keyboard.down('x')
  await page.keyboard.down('x')
  await page.keyboard.up('x')
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await counts(page, '2', '8', '34', '1')
  await page.keyboard.press('ControlOrMeta+z')
  await counts(page, '3', '5', '34', '1')
  await page.getByRole('button', { name: 'Accept all 2 likely ones' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await counts(page, '3', '5', '34', '1')
  await page.getByRole('button', { name: 'Accept all 2 likely ones' }).click()
  await counts(page, '1', '5', '36', '1')

  // By hand: link two rows and take them apart again.
  await page.getByRole('tab', { name: 'Unmatched' }).click()
  await page.getByRole('checkbox', { name: 'M OKAFOR' }).check()
  await expect(page.getByRole('button', { name: 'Link 1 row' })).toBeDisabled()
  await page.getByRole('checkbox', { name: 'Hotel Marisol' }).check()
  await expect(page.getByRole('region', { name: 'Picked rows' })).toContainText('Difference −1,049.00')
  await page.getByRole('button', { name: 'Link 2 rows' }).click()
  await counts(page, '1', '3', '37', '1')
  await page.getByRole('tab', { name: 'Matched' }).last().click()
  await page.getByRole('button', { name: 'Linked by hand' }).click()
  await page.getByRole('button', { name: 'Why these match' }).click()
  await page.getByRole('button', { name: 'Take apart' }).click()
  await counts(page, '1', '5', '36', '1')

  const report = await saved(page, 'Download report')
  expect(report.name).toMatch(/^Reconciliation[ _]\d{4}-\d\d-\d\d\.xlsx$/) // some builds of WebKit write _ for the space
  const summary = openFile(report.bytes).sheets[0].rows
  expect(summary.find((r) => r[0] === 'Adds up')?.[1]).toBe('Yes')
})

test('asks what only a person can know, and remembers the answer for the next files', async ({ page }) => {
  const march = csv('March.csv', `Date,Text,Amount
    03/04/2026,Rent,-900.00
    05/04/2026,Sales,"1,250.00"
    07/04/2026,Fee,-12.00`)
  await give(page, 'First file', march)
  await give(page, 'Second file', csv('Ledger.csv', `Day;Entry;Value
    2026-04-03;Rent;-900,00
    2026-04-05;Sales;1.250,00`))
  await expect(page.getByRole('button', { name: '1 question to answer first' })).toBeDisabled()
  await page.getByRole('group', { name: 'Which day is 03/04/2026?' }).getByRole('button', { name: '3 April' }).click()
  await page.getByRole('button', { name: 'Compare the two files' }).click()
  await counts(page, '0', '1', '2')
  const setup = await saved(page, 'Save setup')
  expect(new TextDecoder().decode(setup.bytes)).not.toMatch(/Rent|900|Ledger/)

  await page.reload()
  await give(page, 'First file', { name: setup.name, mimeType: 'application/json', buffer: Buffer.from(setup.bytes) }, march)
  await expect(page.getByText('3 rows, 3 to 7 Apr 2026')).toBeVisible()
  await expect(page.getByText('Read with your saved setup')).toBeVisible()
})

test('shows hostile text as text', async ({ page }) => {
  await give(page, 'First file', csv('<img src=x onerror=alert(1)>.csv', `Date,Description,Amount
    2026-01-02,<script>alert(1)</script><img src=x onerror=alert(1)>,10.00
    2026-01-03,"=HYPERLINK(""http://example.com"",""x"")",20.00`))
  await give(page, 'Second file', csv('b.csv', `Date,Description,Amount
    2026-01-02,"<svg onload=alert(1)>",10.00`))
  await page.getByRole('button', { name: 'Compare the two files' }).click()
  await page.getByRole('tab', { name: 'Unmatched' }).click()
  await expect(page.getByText('=HYPERLINK("http://example.com","x")')).toBeVisible()
  await page.getByRole('tab', { name: 'Matched' }).last().click()
  await expect(page.getByText('<script>alert(1)</script><img src=x onerror=alert(1)>')).toBeVisible()
  expect(await page.locator('main img, main script').count()).toBe(0)
})

base('cannot open a connection, neither the page nor its worker', async ({ page }) => {
  const others: Request[] = []
  page.on('request', (r) => r.url().includes('example.com') && others.push(r))
  await page.goto('/')
  await page.getByRole('button', { name: 'Try it with sample files' }).click()
  await page.getByRole('button', { name: 'Compare the two files' }).waitFor()
  const attempt = async () => {
    const sent: string[] = []
    const url = 'https://example.com/?secret'
    await fetch(url, { mode: 'no-cors' }).then(() => sent.push('fetch'), () => {})
    await fetch('http://localhost:4173/').then(() => sent.push('own server'), () => {})
    await new Promise<void>((done) => {
      try {
        const s = new WebSocket('wss://example.com')
        s.onopen = () => (sent.push('socket'), done())
        s.onerror = () => done()
      } catch { done() }
    })
    return sent
  }
  expect(await page.evaluate(attempt)).toEqual([])
  expect(page.workers()).toHaveLength(1)
  expect(await page.workers()[0].evaluate(attempt)).toEqual([])
  expect(await page.evaluate(() => new Promise((done) => {
    const i = new Image()
    i.onload = () => done('sent')
    i.onerror = () => done('blocked')
    i.src = 'https://example.com/x.png?secret'
  }))).toBe('blocked')
  // The browser lists what the policy stopped before it left. Anything that got further has another ending.
  expect(others.map((r) => r.failure()?.errorText)).toEqual(others.map(() => 'csp'))
})

test('works after its server is gone', async ({ page }) => {
  const server = await preview({ preview: { port: 0 } })
  await page.goto(server.resolvedUrls!.local[0])
  await page.evaluate(() => document.fonts.ready.then(() => {}))
  await server.close()
  await samples(page)
  await counts(page, '4', '5', '33', '1')
  expect((await saved(page, 'Download report')).bytes.length).toBeGreaterThan(5000)
})

test('lets the columns and the rules be changed', async ({ page }) => {
  await give(page, 'First file', csv('a.csv', `Date,Text,Net,Gross
    2026-01-02,One,10.00,12.00
    2026-01-05,Two,20.00,24.00`))
  await page.getByRole('button', { name: 'Change columns' }).click()
  await page.getByRole('combobox', { name: 'Column Net holds' }).selectOption('')
  await page.getByRole('combobox', { name: 'Column Gross holds' }).selectOption('amount')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('region', { name: 'First file' })).toContainText('36.00')

  await give(page, 'Second file', csv('b.csv', `Date,Text,Amount
    2026-01-02,Uno,12.00
    2026-01-05,Due,23.96`))
  await page.getByRole('button', { name: 'Compare the two files' }).click()
  await expect(page.getByRole('tab', { name: '1 Matched' })).toBeVisible()
  await page.getByRole('button', { name: 'Matching rules' }).click()
  await page.getByLabel('Accepted difference').fill('0,05')
  await page.getByRole('button', { name: 'Compare again' }).click()
  await expect(page.getByRole('tab', { name: '2 Matched' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Proof' })).toContainText('−0.04differences in matches')
})

test('keeps decisions safe when a file is about to change', async ({ page }) => {
  await samples(page)
  await page.getByRole('button', { name: 'Accept', exact: true }).first().click()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Ready to compare' })).toBeVisible()
  await page.getByRole('button', { name: 'Remove' }).first().click()
  await page.getByRole('button', { name: 'Keep my work' }).click()
  await page.goForward()
  await counts(page, '3', '5', '34', '1')
  await page.getByRole('button', { name: 'Files', exact: true }).click()
  await page.getByRole('button', { name: 'Swap sides' }).click()
  await page.getByRole('button', { name: 'Change the file' }).click()
  await expect(page.getByRole('region', { name: 'First file' })).toContainText('Cash book November.xlsx')
  await page.getByRole('button', { name: 'Compare the two files' }).click()
  await counts(page, '4', '5', '33', '1')
})

test('takes a file dropped anywhere on a sheet and says what is wrong with a bad one', async ({ page }) => {
  const data = await page.evaluateHandle(() => {
    const d = new DataTransfer()
    d.items.add(new File(['Date,Text,Amount\n2026-01-02,One,10.00'], 'one.csv'))
    d.items.add(new File(['%PDF-1.7 ...'], 'two.pdf'))
    return d
  })
  await page.locator('.sheet.a').dispatchEvent('drop', { dataTransfer: data })
  await expect(page.getByRole('region', { name: 'First file' })).toContainText('1 row, 2 Jan 2026')
  await expect(page.getByRole('alert')).toContainText('two.pdf: ')
  await expect(page.getByRole('alert')).toContainText('PDF')
})

test('takes pasted rows and files dropped beside the sheets', async ({ page }) => {
  await page.evaluate(() => {
    const field = document.createElement('textarea')
    field.value = 'Date\tText\tAmount\n2026-01-02\tOne\t10.00\n2026-01-03\tTwo\t20.00'
    document.body.append(field)
    field.select()
  })
  await page.keyboard.press('ControlOrMeta+c')
  await page.evaluate(() => document.querySelector('textarea')!.remove())
  await page.keyboard.press('ControlOrMeta+v')
  await expect(page.getByRole('region', { name: 'First file' })).toContainText('2 rows, 2 to 3 Jan 2026')
  const drop = () => page.evaluate(() => {
    const d = new DataTransfer()
    d.items.add(new File(['Date,Text,Amount\n2026-01-02,One,10.00'], 'one.csv'))
    return document.body.dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true }))
  })
  expect(await drop()).toBe(false) // or the browser would leave the page
  await expect(page.getByRole('region', { name: 'Second file' })).toContainText('1 row, 2 Jan 2026')
  await drop()
  await expect(page.getByText('Both sheets are taken.')).toBeVisible()
})

test('fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await fits()
  await samples(page)
  for (const tab of await page.getByRole('tab').all()) {
    await tab.click()
    await fits()
  }
  await page.goBack()
  await fits()
})
