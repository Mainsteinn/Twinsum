import { useRef, useState } from 'preact/hooks'
import { APP, SOURCE, VERSION } from '../app'
import type { Question } from '../core/detect'
import { count, showSpan } from '../core/show'
import type { Mapping } from '../core/types'
import type { FileView, Slot } from '../session'
import { Columns } from './Columns'
import { Findings, money, SHOWN } from './parts'

interface Props {
  files: [FileView | null, FileView | null]
  busy: [string, string]
  problems: [string, string]
  comparing: boolean
  add: (slot: Slot, files: File[]) => void
  samples: () => void
  remove: (slot: Slot) => void
  swap: () => void
  adjust: (slot: Slot, change: Partial<Mapping>) => void
  reopen: (slot: Slot, encoding: string) => void
  clean: (slot: Slot) => void
  compare: () => void
}

const SLOTS = [0, 1] as const

export function Files(props: Props) {
  const { files, busy, problems } = props
  const open = files.flatMap((f) => f?.questions ?? []).length
  const ready = files[0] && files[1] && !busy[0] && !busy[1]
  const empty = !files[0] && !files[1] && !busy[0] && !busy[1]
  return (
    <main class={empty ? 'files' : 'files begun'}>
      <h1>{empty ? 'See exactly where two files disagree' : !ready ? 'Add the other file to compare' : open ? 'Answer first, then compare' : 'Ready to compare'}</h1>
      {empty && (
        <p class="lead">
          Take a bank statement and a ledger, or any two lists of amounts. Twinsum pairs the rows, shows every difference and proves that the totals add up.
          Your files stay on this device.
        </p>
      )}
      <div class="sheets">
        {SLOTS.map((slot) => <Sheet key={slot} slot={slot} file={files[slot]} busy={busy[slot]} problem={problems[slot]}
          add={(list) => props.add(slot, list)} remove={() => props.remove(slot)} />)}
        <div class="overlap">
          {ready
            ? <button class="compare" disabled={open > 0 || props.comparing} onClick={props.compare}>
                {props.comparing ? 'Comparing' : open ? count(open, 'question') : 'Compare'}
                <small>{open ? 'to answer first' : props.comparing ? 'one moment' : 'the two files'}</small>
              </button>
            : <svg viewBox="0 0 40 28" aria-hidden="true"><path d="M0 0h40v10H0zm0 18h40v10H0z" /></svg>}
        </div>
      </div>
      {empty && <p class="try"><button onClick={props.samples}>Try it with sample files</button> <span>One file is enough if you only want to check it for errors. Rows copied from a spreadsheet can be pasted here.</span></p>}
      {(files[0] || files[1]) && (
        <div class="details">
          {SLOTS.map((slot) => {
            const f = files[slot]
            return f ? <Details key={slot} slot={slot} file={f} {...props} /> : <div key={slot} />
          })}
        </div>
      )}
      {files[0] && files[1] && <p class="try"><button onClick={props.swap}>Swap sides</button></p>}
      {empty && <About />}
    </main>
  )
}

function Sheet({ slot, file, busy, problem, add, remove }: {
  slot: Slot; file: FileView | null; busy: string; problem: string; add: (files: File[]) => void; remove: () => void
}) {
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const drop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    const list = [...(e.dataTransfer?.files ?? [])]
    if (list.length) add(list)
  }
  return (
    <section class={`sheet ${slot ? 'b' : 'a'}${over ? ' over' : ''}`} aria-label={slot ? 'Second file' : 'First file'}
      onDragOver={(e) => (e.preventDefault(), setOver(true))} onDragLeave={() => setOver(false)} onDrop={drop}>
      <input ref={input} type="file" multiple hidden onChange={(e) => {
        const list = [...(e.currentTarget.files ?? [])]
        e.currentTarget.value = ''
        if (list.length) add(list)
      }} />
      {busy
        ? <div class="reading" role="status"><h2>{busy}</h2><p>Reading</p></div>
        : file
          ? <>
              <h2><bdi>{file.name}</bdi></h2>
              <p>{count(file.entries, 'row')}{file.period ? `, ${showSpan(...file.period)}` : ''}</p>
              <p class="total">
                {file.totals.slice(0, SHOWN).map((t) => <span key={t.currency}>{money(t.sum, file.scale)} {t.currency}</span>)}
                {file.totals.length > SHOWN && <span>and {count(file.totals.length - SHOWN, 'more currency', 'more currencies')}</span>}
              </p>
              <p class="do"><button onClick={() => input.current?.click()}>Replace</button><button onClick={remove}>Remove</button></p>
            </>
          : <>
              <h2>{slot ? 'Then a ledger' : 'First a bank statement'}</h2>
              <p>{slot ? 'or any other list of amounts' : 'or any list of amounts'}</p>
              <p class="do"><button onClick={() => input.current?.click()}>Choose file</button><span class="drop">or drop it here</span></p>
              <p class="kinds">Excel, CSV, CAMT.053, MT940, OFX</p>
            </>}
      {problem && <p class="problem" role="alert">{problem}</p>}
    </section>
  )
}

function Details({ slot, file, adjust, reopen, clean }: Pick<Props, 'adjust' | 'reopen' | 'clean'> & { slot: Slot; file: FileView }) {
  const [editing, setEditing] = useState(false)
  const name = (i: number) => file.columns[i]?.heading || `Column ${i + 1}`
  const { columns, text, dayOrder, decimal, swapDays } = file.mapping
  const lines: [string, string][] = ([
    ['Date', columns.date], ['Money out', columns.debit], ['Money in', columns.credit], ['Amount', columns.debit === undefined && columns.credit === undefined ? columns.amount : undefined],
    ['In or out', columns.direction], ['Currency', columns.currency], ['Reference', columns.reference],
  ] as const).flatMap(([label, i]) => (i === undefined ? [] : [[label, name(i)] as [string, string]]))
  if (text.length) lines.push(['Description', text.map(name).join(', ')])
  const unread = columns.amount === undefined && columns.debit === undefined && columns.credit === undefined
  return (
    <section class={`detail ${slot ? 'b' : 'a'}`} aria-label={file.name}>
      {file.questions.map((q) => <Ask key={q.id} question={q} answer={(c) => adjust(slot, c)} />)}
      <h3>{file.questions.length ? 'Checks so far' : 'Checks'}</h3>
      {unread ? <p class="quiet">No column with amounts was found. Choose it under "How it was read".</p> : <Findings list={file.findings} />}
      <h3>How it was read</h3>
      {file.recalled && <p class="quiet">Read with your saved setup.</p>}
      <dl class="read">
        {lines.map(([label, value]) => <><dt>{label}</dt><dd><bdi>{value}</bdi></dd></>)}
        {dayOrder && <><dt>03/04 means</dt><dd>{dayOrder === 'dmy' ? '3 April' : '4 March'}</dd></>}
        {decimal && <><dt>Cents after</dt><dd>{decimal === '.' ? 'a point' : 'a comma'}</dd></>}
        {swapDays && <><dt>Repaired</dt><dd>Days and months swapped by a spreadsheet</dd></>}
      </dl>
      <p class="do">
        <button onClick={() => setEditing(true)}>Change columns</button>
        <button onClick={() => clean(slot)} disabled={!file.entries}>Download clean copy</button>
      </p>
      {editing && <Columns file={file} close={() => setEditing(false)} adjust={(c) => adjust(slot, c)} reopen={(e) => reopen(slot, e)} />}
    </section>
  )
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** A question that only a person can answer, because the file fits both readings. */
function Ask({ question: { id, sample, hint }, answer }: { question: Question; answer: (change: Partial<Mapping>) => void }) {
  const numbers = sample.match(/\d+/g)?.map(Number) ?? []
  const day = (d: number, m: number) => `${d} ${MONTHS[m - 1]}`
  if (id === 'dayOrder') {
    const [x, y] = numbers[0] > 31 ? [numbers[1], numbers[2]] : numbers
    return (
      <Choice title={`Which day is ${sample}?`} text={hint ? 'The whole file fits both. The first answer gives a shorter period, so it is likelier.' : 'The whole file fits both.'}
        options={(['dmy', 'mdy'] as const).map((o) => [o === 'dmy' ? day(x, y) : day(y, x), () => answer({ dayOrder: o })] as const).sort((p) => (hint === 'mdy' && p[0] === day(y, x) ? -1 : 0))} />
    )
  }
  if (id === 'decimal') {
    const mark = sample.includes(',') ? ',' : '.'
    const digits = sample.replace(/[^\d.,]/g, '')
    const whole = Number(digits.replace(/[.,]/g, '')).toLocaleString('en')
    return (
      <Choice title={`How much is ${sample}?`} text={`No amount in the file shows whether the ${mark === ',' ? 'comma' : 'point'} separates thousands or cents.`}
        options={[[`${whole}.00`, () => answer({ decimal: mark === ',' ? '.' : ',' })], [`${digits.replace(',', '.')} (three decimals)`, () => answer({ decimal: mark })]]} />
    )
  }
  const [, m, d] = numbers
  return (
    <Choice title="Did a spreadsheet swap days and months?" text="Real dates in this file never pass the 12th, while dates kept as text always do. That is the trace of a spreadsheet set to another country."
      options={[[`Yes, ${day(d, m)} is really ${day(m, d)}`, () => answer({ swapDays: true })], [`No, ${day(d, m)} is right`, () => answer({ swapDays: false })]]} />
  )
}

function Choice({ title, text, options }: { title: string; text: string; options: (readonly [string, () => void])[] }) {
  return (
    <div class="ask" role="group" aria-label={title}>
      <h3>{title}</h3>
      <p>{text}</p>
      <p class="do">{options.map(([label, pick]) => <button key={label} onClick={pick}>{label}</button>)}</p>
    </div>
  )
}

const About = () => (
  <section class="about">
    <h2>What it does</h2>
    <dl>
      <div><dt>Reads what banks and accounting programs export</dt><dd>In any language and any number style. It knows that 1,234.50 and 1.234,50 are the same, and it asks when 03/04 could be two different days.</dd></div>
      <div><dt>Checks each file on its own</dt><dd>Running balances that break, rows entered twice, payments made twice, numbers missing from a series, dates and amounts that cannot be right.</dd></div>
      <div><dt>Pairs one row with one, or with many</dt><dd>It finds the payment that covers three invoices and the deposit that holds a weekend of sales. Whatever is uncertain waits for your decision, with the reasons beside it.</dd></div>
      <div><dt>Proves the result</dt><dd>Every row ends up in exactly one place, so both totals always connect to the cent. The Excel report shows the same proof with live formulas.</dd></div>
      <div><dt>Works again next month</dt><dd>Save your setup once and drop it in with the next two files.</dd></div>
      <div><dt>Keeps your files to itself</dt><dd>There is no server and no account. The page has your browser refuse every request it could make, so nothing is sent behind your back. Switch off your internet and it still works.</dd></div>
    </dl>
    <p>{APP} {VERSION} is free software under the GNU General Public License. <a href={SOURCE}>Source code</a> <a href="./licences.txt">Licences</a></p>
  </section>
)
