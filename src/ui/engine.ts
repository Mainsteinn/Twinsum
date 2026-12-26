import type { Session } from '../session'
import type { Reply } from '../worker'
// Inline, because a worker made from a blob is bound by the page's own policy: it cannot open a connection either, whatever server delivers the page.
import EngineWorker from '../worker?worker&inline'

type Method = 'open' | 'reopen' | 'adjust' | 'remove' | 'swap' | 'useSetup' | 'saveSetup' | 'compare' | 'report' | 'clean'
type Engine = { [K in Method]: (...args: Parameters<Session[K]>) => Promise<Awaited<ReturnType<Session[K]>>> }

const waiting = new Map<number, { done: (v: never) => void; fail: (e: Error) => void }>()
let last = 0
let worker: Worker | null = null
let crashed = (): void => {}
/** Called when the browser stopped the worker. The files it held are gone then. */
export const whenCrashed = (f: () => void): void => void (crashed = f)

function start(): Worker {
  const w = new EngineWorker()
  w.addEventListener('message', ({ data }: MessageEvent<Reply>) => {
    const [id, ok, value] = data
    const call = waiting.get(id)
    waiting.delete(id)
    if (ok) call?.done(value as never)
    else call?.fail(new Error(value))
  })
  w.addEventListener('error', () => {
    // Usually out of memory. A new worker starts with the next call.
    for (const call of waiting.values()) call.fail(new Error('The browser stopped the work, most likely because the file needs more memory than it allows. Try a shorter period.'))
    waiting.clear()
    w.terminate()
    worker = null
    crashed()
  })
  return w
}

/** The same functions as the session, but they run in the background and answer later. */
export const engine = new Proxy({} as Engine, {
  get: (_, method: string) => (...args: unknown[]) => new Promise((done, fail) => {
    worker ??= start()
    waiting.set(++last, { done, fail })
    worker.postMessage([last, method, args])
  }),
})
