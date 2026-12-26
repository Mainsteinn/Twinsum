/** Something the person can fix. The message says what is wrong and what to do about it. */
export class FileProblem extends Error {
  override name = 'FileProblem'
}
