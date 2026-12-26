import { render, type ComponentChildren } from 'preact'
import { useEffect, useRef } from 'preact/hooks'

export function Dialog({ title, close, children, wide }: { title: string; close: () => void; children: ComponentChildren; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])
  return (
    <dialog ref={ref} class={wide ? 'wide' : ''} aria-label={title} onClose={close} onClick={(e) => e.target === ref.current && ref.current?.close()}>
      <div class="inside">
        <header><h2>{title}</h2><button onClick={() => ref.current?.close()}>Close</button></header>
        {children}
      </div>
    </dialog>
  )
}

/** Asks a yes-or-no question before something cannot be taken back. */
export function ask({ title, text, yes, no }: { title: string; text: string; yes: string; no: string }): Promise<boolean> {
  const host = document.createElement('div')
  document.body.append(host)
  return new Promise((done) => {
    let answer = false
    const finish = () => {
      render(null, host)
      host.remove()
      done(answer)
    }
    render(<Question title={title} text={text} yes={yes} no={no} pick={(v) => (answer = v)} finish={finish} />, host)
  })
}

function Question({ title, text, yes, no, pick, finish }: { title: string; text: string; yes: string; no: string; pick: (v: boolean) => void; finish: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => ref.current?.showModal(), [])
  const choose = (v: boolean) => {
    pick(v)
    ref.current?.close()
  }
  return (
    <dialog ref={ref} aria-label={title} onClose={finish}>
      <div class="inside">
        <h2>{title}</h2>
        <p>{text}</p>
        <p class="do"><button class="main" onClick={() => choose(false)}>{no}</button><button onClick={() => choose(true)}>{yes}</button></p>
      </div>
    </dialog>
  )
}
