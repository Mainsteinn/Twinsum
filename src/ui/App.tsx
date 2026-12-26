import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { APP } from '../app'
import { MAX_FILE, tooLarge } from '../core/limits'
import { count } from '../core/show'
import { apply } from '../match/decide'
import type { Decision } from '../match/types'
import { SAMPLES } from '../sample'
import type { Comparison, FileView, Slot } from '../session'
import { USUAL, type Rules } from '../setup'
import { ask } from './Dialog'
import { engine, whenCrashed } from './engine'
import { Files } from './Files'
import { Logo } from './parts'
import { Result } from './Result'
import { save } from './save'

const EMPTY: [string, string] = ['', '']
const isSetup = (f: File) => /\.json$/i.test(f.name)
const both = <T,>(pair: [T, T], slot: Slot, value: T): [T, T] => (slot ? [pair[0], value] : [value, pair[1]])

export function App() {
  const [files, setFiles] = useState<[FileView | null, FileView | null]>([null, null])
  const [busy, setBusy] = useState(EMPTY)
  const [problems, setProblems] = useState(EMPTY)
  const [notice, setNotice] = useState('')
  const [rules, setRules] = useState<Rules>(USUAL)
  /** Each step holds the decisions of one action, so that Undo takes back all of them. */
  const [steps, setSteps] = useState<Decision[][]>([])
  const decisions = useMemo(() => steps.flat(), [steps])
  const [comparison, setComparison] = useState<Comparison | null>(null)
  const [comparing, setComparing] = useState(false)
  const [writing, setWriting] = useState(false)
  const [showResult, setShowResult] = useState(false)
  /** The result is a step of its own in the browser's history, so that Back returns to the files. */
  const openResult = () => {
    if (!showResult) history.pushState({ result: true }, '')
    setShowResult(true)
  }
  useEffect(() => {
    const step = () => setShowResult(history.state?.result === true)
    addEventListener('popstate', step)
    return () => removeEventListener('popstate', step)
  }, [])
  const run = useRef(0)

  useEffect(() => whenCrashed(() => {
    setFiles([null, null])
    setComparison(null)
    setShowResult(false)
    setBusy(EMPTY)
  }), [])

  // Decisions are work. Leaving the page by accident should not throw them away.
  useEffect(() => {
    if (!steps.length) return
    const warn = (e: Event) => e.preventDefault()
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [steps.length > 0])

  const forget = () => {
    setComparison(null)
    setSteps([])
  }

  const [kept, setKept] = useState(0)
  /** Changing a file starts the comparison over, so decisions already made are only dropped after a yes. */
  const change = async (step: () => void) => {
    const yes = !decisions.length || await ask({
      title: 'Start the comparison over?',
      text: `You decided on ${count(decisions.length, 'match', 'matches')}. Changing a file clears that work.`,
      yes: 'Change the file', no: 'Keep my work',
    })
    if (yes) step()
    else setKept(kept + 1) // draws the choices anew, so that none shows a change that was not made
  }

  /** Runs one step on one file, showing that it is busy and what went wrong. */
  const work = async (slot: Slot, name: string, step: () => Promise<FileView | null>) => {
    setBusy((b) => both(b, slot, name))
    setProblems((p) => both(p, slot, ''))
    setNotice('')
    try {
      const view = await step()
      setFiles((f) => both(f, slot, view))
      forget()
    } catch (e) {
      setProblems((p) => both(p, slot, `${name}: ${(e as Error).message}`))
    }
    setBusy((b) => both(b, slot, ''))
  }

  /** Takes what was dropped on one sheet. A second file goes to the other sheet, and a saved setup applies to both. */
  const add = async (slot: Slot, list: File[]) => {
    for (const file of list.filter(isSetup)) {
      const used = await engine.useSetup(await file.text())
      if (!used) {
        setNotice(`${file.name} is not a setup saved by ${APP}.`)
        continue
      }
      setRules(used.rules)
      setFiles(used.views as typeof files)
      forget()
      setNotice(used.views.some(Boolean) ? 'Setup applied.' : 'Setup loaded. Now add the files.')
    }
    list.filter((f) => !isSetup(f)).slice(0, 2).forEach((file, i) => {
      const at = (i ? 1 - slot : slot) as Slot
      void work(at, file.name, async () => {
        if (file.size > MAX_FILE) throw tooLarge()
        return engine.open(at, file.name, new Uint8Array(await file.arrayBuffer()))
      })
    })
  }

  const compare = async (next: Rules) => {
    const mine = ++run.current
    setRules(next)
    setComparing(true)
    setNotice('')
    try {
      const c = await engine.compare(next, decisions)
      if (mine !== run.current) return
      setComparison(c)
      openResult()
    } catch (e) {
      setNotice((e as Error).message)
    }
    if (mine === run.current) setComparing(false)
  }

  // A file dropped beside the sheets would replace the page. It goes to the free sheet instead, and so do rows pasted from a spreadsheet.
  useEffect(() => {
    const take = (list: File[]) => {
      if (!list.length || showResult) return
      const free = list.every(isSetup) ? 0 : files.findIndex((f, i) => !f && !busy[i])
      if (free < 0) setNotice('Both sheets are taken. Remove a file first.')
      else void change(() => add(free as Slot, list))
    }
    const over = (e: Event) => e.preventDefault()
    const drop = (e: DragEvent) => {
      if (e.defaultPrevented) return
      e.preventDefault()
      take([...(e.dataTransfer?.files ?? [])])
    }
    const paste = (e: ClipboardEvent) => {
      if ((e.target as Element).closest?.('input, dialog')) return
      const text = e.clipboardData?.getData('text/plain') ?? ''
      const rows = text.trim().split('\n').length
      take(rows > 1 ? [new File([text], `Pasted ${rows} rows`)] : [...(e.clipboardData?.files ?? [])])
    }
    // Safari offers Paste in its menus only if the page answers this.
    const offer = (e: Event) => (e.target as Element).closest?.('input, dialog') || e.preventDefault()
    addEventListener('dragover', over)
    addEventListener('drop', drop)
    addEventListener('beforepaste', offer)
    addEventListener('paste', paste)
    return () => {
      removeEventListener('dragover', over)
      removeEventListener('drop', drop)
      removeEventListener('beforepaste', offer)
      removeEventListener('paste', paste)
    }
  })

  const result = useMemo(() => comparison && apply(comparison.base, decisions), [comparison, decisions])

  const samples = () => SAMPLES.forEach((s, i) => void work(i as Slot, s.name, () => engine.open(i as Slot, s.name, s.make())))

  const download = async (name: string, step: () => Promise<Uint8Array | string>, type: string) => {
    setWriting(true)
    setNotice('')
    try {
      await save(name, await step(), type)
    } catch (e) {
      setNotice((e as Error).message)
    }
    setWriting(false)
  }
  const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  const stamp = new Date().toISOString().slice(0, 10)

  return (
    <>
      <header class="top">
        <button class="brand" onClick={() => showResult && history.back()} aria-label={`${APP}, show the files`}><Logo />{APP}</button>
        {showResult && comparison && (
          <nav aria-label="Result">
            <button onClick={() => history.back()}>Files</button>
            <button onClick={() => download(`${APP} setup.json`, () => engine.saveSetup(rules), 'application/json')}
              title="Keeps the columns, answers and rules for next month's files. It holds none of your data.">Save setup</button>
            <button class="main" disabled={writing} onClick={() => download(`Reconciliation ${stamp}.xlsx`, () => engine.report(decisions), XLSX)}>{writing ? 'Writing report' : 'Download report'}</button>
          </nav>
        )}
      </header>
      <p class="notice" role="status">{notice}</p>
      {showResult && comparison && result && files[0] && files[1]
        ? <Result comparison={comparison} result={result} files={files as [FileView, FileView]} rules={rules} busy={comparing}
            steps={steps} setSteps={setSteps} compare={compare} />
        : <Files key={kept} files={files} busy={busy} problems={problems} comparing={comparing} samples={samples}
            add={(slot, list) => change(() => add(slot, list))}
            remove={(slot) => change(() => work(slot, '', async () => (await engine.remove(slot), null)))}
            swap={() => change(async () => {
              await engine.swap()
              setFiles(([a, b]) => [b, a])
              setProblems(([a, b]) => [b, a])
              forget()
            })}
            adjust={(slot, step) => change(() => work(slot, files[slot]!.name, () => engine.adjust(slot, step)))}
            reopen={(slot, encoding) => change(() => work(slot, files[slot]!.name, () => engine.reopen(slot, encoding)))}
            clean={(slot) => download(`${files[slot]!.name.replace(/\.\w+$/, '')} clean.xlsx`, () => engine.clean(slot), XLSX)}
            compare={() => (comparison ? openResult() : compare(rules))} />}
    </>
  )
}
