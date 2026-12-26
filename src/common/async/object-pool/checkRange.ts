/**
 * Throws unless `start` and `end`, the bounds of a range of indexes, are integers with 0 <= start <= end. The message
 * of the error starts with `prefix`
 */
export function checkRange(start: number, end: number, prefix: string): void {
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end < start
  ) {
    throw new Error(
      `${prefix} start (${start}) and end (${end}) should be integers with 0 <= start <= end`,
    )
  }
}
