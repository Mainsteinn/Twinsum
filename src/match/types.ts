export type Signs = 'same' | 'reversed' | 'ignore'

export interface Settings {
  /** Days that may lie between the two dates of one payment. */
  days: number
  /** Accepted difference in whole units of the common scale. */
  tolerance: number
  /** Accepted difference as a percentage of the amount. The wider of the two limits counts. */
  percent: number
  /** Most rows that may be searched for a sum. 1 turns that search off. */
  groupSize: number
}

export type Rule =
  // Matched, or to be confirmed when something speaks against it.
  | 'reference'
  | 'amount'
  | 'tolerance'
  | 'group-reference'
  | 'group-day'
  | 'group-sum'
  // Always to be confirmed.
  | 'late'
  | 'sign'
  | 'digits'
  | 'shifted'
  | 'difference'
  | 'offset'
  // Made by the person.
  | 'manual'

export type Strength = 'strong' | 'fair' | 'weak'

/** Indexes of entries on both sides that belong together. */
export interface Link {
  a: number[]
  b: number[]
}

export interface Group extends Link {
  status: 'matched' | 'review'
  rule: Rule
  /** Sum of a minus sum of b. */
  difference: number
  strength: Strength
  /** Other rows or combinations that would fit about as well. */
  rivals: number
  /** Both rows name a document, or a party, and not the same one. */
  conflict?: 'document' | 'party'
  /** Accepted or made by the person. */
  confirmed?: boolean
}

export type OpenKind = 'copy' | 'outside' | 'timing' | 'charge' | 'undated' | 'none' | 'undone'

export interface Open {
  index: number
  kind: OpenKind
  /** The row in the same file that this one repeats. */
  twin?: number
}

export interface Result {
  groups: Group[]
  onlyA: Open[]
  onlyB: Open[]
}

/** What the person decided about the result. Decisions are replayed on top of it, so each one can be taken back. */
export type Decision =
  | { kind: 'accept'; group: Group }
  | { kind: 'link'; group: Group }
  | { kind: 'undo'; group: Group }

export const keyOf = (l: Link): string => `${[...l.a].sort((x, y) => x - y).join()}|${[...l.b].sort((x, y) => x - y).join()}`
