import { FileProblem } from './problem'

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

/** Replaces character references. Entities a file defines for itself are left as text, so none can expand. */
export function unescapeXml(s: string): string {
  if (!s.includes('&')) return s
  return s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|\w{1,8});/gi, (all, name: string) => {
    if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? all
    const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1))
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
  })
}

export interface Handler {
  open(name: string, attributes: string, empty: boolean): void
  close(name: string): void
  text(value: string): void
}

/** Walks through markup in one pass. Names come without their prefix, text comes unescaped. */
export function scan(xml: string, on: Handler): void {
  let at = 0
  const end = xml.length
  while (at < end) {
    const lt = xml.indexOf('<', at)
    if (lt < 0) {
      on.text(unescapeXml(xml.slice(at)))
      return
    }
    if (lt > at) on.text(unescapeXml(xml.slice(at, lt)))
    const next = xml.charCodeAt(lt + 1)
    if (next === 33) {
      // <!-- comment -->, <![CDATA[ text ]]> or a document type, whose content is never used.
      if (xml.startsWith('<!--', lt)) at = after(xml, '-->', lt + 4)
      else if (xml.startsWith('<![CDATA[', lt)) {
        const stop = xml.indexOf(']]>', lt + 9)
        on.text(xml.slice(lt + 9, stop < 0 ? end : stop))
        at = stop < 0 ? end : stop + 3
      } else {
        at = after(xml, '>', lt)
        const bracket = xml.slice(lt, at).indexOf('[')
        if (bracket >= 0) at = after(xml, ']>', lt + bracket)
      }
      continue
    }
    if (next === 63) {
      at = after(xml, '?>', lt + 2)
      continue
    }
    const gt = tagEnd(xml, lt + 1)
    if (next === 47) on.close(local(xml.slice(lt + 2, gt).trim()))
    else {
      const empty = xml.charCodeAt(gt - 1) === 47
      const inner = xml.slice(lt + 1, empty ? gt - 1 : gt)
      const space = inner.search(/\s/)
      on.open(local(space < 0 ? inner : inner.slice(0, space)), space < 0 ? '' : inner.slice(space), empty)
    }
    at = gt + 1
  }
}

function after(s: string, mark: string, from: number): number {
  const i = s.indexOf(mark, from)
  return i < 0 ? s.length : i + mark.length
}

/** The end of a tag, skipping any > inside a quoted attribute. */
function tagEnd(xml: string, from: number): number {
  for (let i = from; i < xml.length; i++) {
    const c = xml.charCodeAt(i)
    if (c === 62) return i
    if (c === 34 || c === 39) {
      i = xml.indexOf(c === 34 ? '"' : "'", i + 1)
      if (i < 0) break
    }
  }
  return xml.length
}

function local(name: string): string {
  const colon = name.indexOf(':')
  return colon < 0 ? name : name.slice(colon + 1)
}

/** One attribute from the raw text of a tag. */
export function attribute(raw: string, name: string): string | undefined {
  let from = 0
  for (;;) {
    const i = raw.indexOf(name, from)
    if (i < 0) return undefined
    from = i + name.length
    const before = i === 0 ? ' ' : raw[i - 1]
    if (before !== ':' && before.trim() !== '') continue
    const m = /^\s*=\s*("([^"]*)"|'([^']*)')/.exec(raw.slice(from, from + 4096))
    if (m) return unescapeXml(m[2] ?? m[3])
  }
}

export interface Node {
  name: string
  attributes: string
  children: Node[]
  text: string
}

/** A small tree, for bank files where every field has a fixed place. */
export function tree(xml: string): Node {
  const root: Node = { name: '', attributes: '', children: [], text: '' }
  const stack = [root]
  scan(xml, {
    open(name, attributes, empty) {
      if (stack.length > 200) throw new FileProblem('This bank file is damaged. Download it again from your bank.')
      const node: Node = { name, attributes, children: [], text: '' }
      stack[stack.length - 1].children.push(node)
      if (!empty) stack.push(node)
    },
    close(name) {
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].name !== name) continue
        stack.length = i
        return
      }
    },
    text(value) {
      stack[stack.length - 1].text += value
    },
  })
  return root
}

/** All nodes at a path such as "NtryDtls/TxDtls". */
export function all(node: Node | undefined, path: string): Node[] {
  let level = node ? [node] : []
  for (const name of path.split('/')) level = level.flatMap((n) => n.children.filter((c) => c.name === name))
  return level
}

/** The text of the first node found at any of the paths. */
export function textAt(node: Node | undefined, ...paths: string[]): string {
  for (const path of paths) {
    const value = all(node, path)[0]?.text.trim()
    if (value) return value
  }
  return ''
}
