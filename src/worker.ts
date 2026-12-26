import { FileProblem } from './core/problem'
import { Session } from './session'

export type Request = [id: number, method: string, args: unknown[]]
export type Reply = [id: number, ok: true, value: unknown] | [id: number, ok: false, message: string]

const session = new Session()

addEventListener('message', async (event: MessageEvent<Request>) => {
  const [id, method, args] = event.data
  let reply: Reply
  try {
    const run = session[method as keyof Session] as (...a: unknown[]) => unknown
    reply = [id, true, await run.apply(session, args)]
  } catch (e) {
    reply = [id, false, describe(e)]
  }
  postMessage(reply)
})

/** Problems with a file come with advice. Anything else is a fault in the program, so it says what happened. */
const describe = (e: unknown): string =>
  e instanceof FileProblem ? e.message : `This did not work because of a fault in the program (${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}).`
