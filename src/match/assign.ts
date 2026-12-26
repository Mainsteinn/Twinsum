export interface Edge {
  a: number
  b: number
  score: number
}

/** Pairs that hang together because they share rows, and the rows they cover. */
export interface Cluster {
  edges: Edge[]
  rowsA: number
  rowsB: number
}

/** Splits the pairs into independent clusters that share no row. */
export function clusters(edges: Edge[], sizeA: number, sizeB: number): Cluster[] {
  const parent = new Int32Array(sizeA + sizeB).map((_, i) => i)
  const root = (k: number): number => {
    while (parent[k] !== k) {
      parent[k] = parent[parent[k]]
      k = parent[k]
    }
    return k
  }
  for (const e of edges) parent[root(e.a)] = root(sizeA + e.b)
  const out = new Map<number, Cluster>()
  const seen = new Uint8Array(sizeA + sizeB)
  for (const e of edges) {
    const k = root(e.a)
    let c = out.get(k)
    if (!c) out.set(k, (c = { edges: [], rowsA: 0, rowsB: 0 }))
    c.edges.push(e)
    if (!seen[e.a]) c.rowsA++
    if (!seen[sizeA + e.b]) c.rowsB++
    seen[e.a] = seen[sizeA + e.b] = 1
  }
  return [...out.values()]
}

/**
 * Picks pairs so that the total score is as high as possible and no row is used twice.
 * Small clusters are solved exactly, very large ones by taking the best pair first.
 */
export function assign({ edges, rowsA, rowsB }: Cluster): Edge[] {
  if (edges.length === 1) return edges
  return Math.min(rowsA, rowsB) <= 80 && rowsA * rowsB <= 40_000 ? exact(edges) : greedy(edges)
}

function greedy(edges: Edge[]): Edge[] {
  const usedA = new Set<number>()
  const usedB = new Set<number>()
  return [...edges]
    .sort((x, y) => y.score - x.score || x.a - y.a || x.b - y.b)
    .filter((e) => {
      if (usedA.has(e.a) || usedB.has(e.b)) return false
      usedA.add(e.a)
      usedB.add(e.b)
      return true
    })
}

/** The Hungarian method. Every row may also stay unassigned at no cost. */
function exact(edges: Edge[]): Edge[] {
  let rows = [...new Set(edges.map((e) => e.a))].sort((x, y) => x - y)
  let columns = [...new Set(edges.map((e) => e.b))].sort((x, y) => x - y)
  const turned = rows.length > columns.length
  if (turned) [rows, columns] = [columns, rows]
  const n = rows.length
  const real = columns.length
  const m = real + n
  const rowAt = new Map(rows.map((v, i) => [v, i + 1]))
  const columnAt = new Map(columns.map((v, i) => [v, i + 1]))
  const cost = Array.from({ length: n + 1 }, () => new Float64Array(m + 1))
  const byCell = new Map<number, Edge>()
  for (const e of edges) {
    const i = rowAt.get(turned ? e.b : e.a)!
    const j = columnAt.get(turned ? e.a : e.b)!
    cost[i][j] = -e.score
    byCell.set(i * (m + 1) + j, e)
  }
  const u = new Float64Array(n + 1)
  const v = new Float64Array(m + 1)
  const owner = new Int32Array(m + 1)
  const way = new Int32Array(m + 1)
  for (let i = 1; i <= n; i++) {
    owner[0] = i
    let j0 = 0
    const least = new Float64Array(m + 1).fill(Infinity)
    const used = new Uint8Array(m + 1)
    do {
      used[j0] = 1
      const i0 = owner[j0]
      let delta = Infinity
      let j1 = 0
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue
        const c = cost[i0][j] - u[i0] - v[j]
        if (c < least[j]) {
          least[j] = c
          way[j] = j0
        }
        if (least[j] < delta) {
          delta = least[j]
          j1 = j
        }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          u[owner[j]] += delta
          v[j] -= delta
        } else least[j] -= delta
      }
      j0 = j1
    } while (owner[j0] !== 0)
    do {
      const j1 = way[j0]
      owner[j0] = owner[j1]
      j0 = j1
    } while (j0)
  }
  const picked: Edge[] = []
  for (let j = 1; j <= real; j++) {
    const e = owner[j] ? byCell.get(owner[j] * (m + 1) + j) : undefined
    if (e) picked.push(e)
  }
  return picked
}
