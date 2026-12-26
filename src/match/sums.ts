export interface Budget {
  /** Steps left before the search gives up. */
  steps: number
}

/**
 * Finds the smallest sets of values that add up to the target, at most `want` of them, all of the same size.
 * Values and target are positive. Fewer rows is the simpler explanation, so sizes are tried in order.
 */
export function findSums(values: number[], target: number, tolerance: number, maxSize: number, want: number, budget: Budget): number[][] {
  const order = values.map((v, i) => [v, i] as const).filter(([v]) => v > 0 && v <= target + tolerance).sort((x, y) => y[0] - x[0])
  const v = order.map(([x]) => x)
  const n = v.length
  const prefix = [0]
  for (const x of v) prefix.push(prefix[prefix.length - 1] + x)
  if (prefix[n] < target - tolerance) return []
  const found: number[][] = []
  const chosen: number[] = []
  const walk = (from: number, left: number, need: number): void => {
    if (found.length >= want || budget.steps-- <= 0) return
    if (need === 1) {
      // The list is sorted, so the last value can be looked up.
      let lo = from
      let hi = n
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (v[mid] > left + tolerance) lo = mid + 1
        else hi = mid
      }
      for (let i = lo; i < n && v[i] >= left - tolerance && found.length < want; i++) found.push([...chosen, i])
      return
    }
    for (let i = from; i <= n - need; i++) {
      if (v[i] > left + tolerance) continue
      // Even the largest values that remain are too small.
      if (prefix[i + need] - prefix[i] < left - tolerance) return
      // Even the smallest values that remain are too large.
      if (v[i] + prefix[n] - prefix[n - need + 1] > left + tolerance) continue
      chosen.push(i)
      walk(i + 1, left - v[i], need - 1)
      chosen.pop()
      if (found.length >= want || budget.steps <= 0) return
    }
  }
  for (let size = 2; size <= Math.min(maxSize, n) && !found.length && budget.steps > 0; size++) walk(0, target, size)
  return found.map((set) => set.map((i) => order[i][1]))
}

const gcd = (a: number, b: number): number => {
  while (b) [a, b] = [b, a % b]
  return a
}

/**
 * How many sets of up to 2, 3, 4 … values would hit the target by pure luck.
 * Round amounts hit each other often, exact cents almost never. Below 0.01 a sum is hardly ever a coincidence.
 */
export function luck(values: number[], target: number, tolerance: number, maxSize: number): number[] {
  const v = values.filter((x) => x > 0 && x <= target + tolerance)
  const n = v.length
  if (n < 2) return []
  const step = v.reduce(gcd, target)
  const mean = v.reduce((s, x) => s + x, 0) / n
  const spread = Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / n)
  const out: number[] = []
  let ways = n
  let expected = 0
  for (let k = 2; k <= Math.min(maxSize, n); k++) {
    ways = (ways * (n - k + 1)) / k
    // Sums of k values spread out like a bell curve around k times the mean.
    const width = Math.max(Math.sqrt(k * (1 - (k - 1) / Math.max(n - 1, 1))) * spread, step)
    const density = Math.exp(-(((target - k * mean) / width) ** 2) / 2) / (2.5066 * width)
    expected += ways * Math.min(1, density * Math.max(step, 2 * tolerance + 1))
    out.push(expected)
  }
  return out
}
