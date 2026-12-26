import { FileProblem } from './problem'
import type { Cell, Row } from './types'

/** The browser cannot hold more text than this in one piece. */
export const MAX_FILE = 400_000_000
/** What spreadsheets allow. */
const MAX_COLUMNS = 16_384
const MAX_CELLS = 60_000_000
/** A longer text says nothing more about an entry, and a missing quote can turn the rest of a file into one cell. */
const MAX_TEXT = 2_000

export const cut = (s: string): string => (s.length > MAX_TEXT ? s.slice(0, MAX_TEXT) : s)

export const tooLarge = (): FileProblem => new FileProblem('This file is too large to open here. Export a shorter period, or split it into smaller files.')

/** Gives a function that puts cells into their columns. A broken file cannot use it to fill the memory with empty cells. */
export function placer(): (row: Row, column: number, cell: Cell) => void {
  let room = MAX_CELLS
  return (row, column, cell) => {
    if (!(column >= 0 && column < MAX_COLUMNS)) return
    room -= Math.max(1, column + 1 - row.length)
    if (room < 0) throw tooLarge()
    while (row.length < column) row.push(null)
    row[column] = typeof cell === 'string' ? cut(cell) : cell
  }
}
