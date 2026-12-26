/**
 * Throws unless `count`, a number of slots of a pool, is an integer >= 0. The message of the error starts with `prefix`
 */
export function checkPoolCount(count: number, prefix: string): void {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`${prefix} count (${count}) should be an integer >= 0`)
  }
}
