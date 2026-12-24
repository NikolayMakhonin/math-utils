import { checkJsonLike } from './checkJsonLike'
import { isPlainObject } from './isPlainObject'

/* eslint-disable sonarjs/strings-comparison -- Texts go by their code units, as in Array.prototype.sort without a
   comparator, so the order is the same in every locale */

/**
 * A total order of JSON data, as a comparator for Array.prototype.sort. It returns 0 exactly when deepEqualJsonLike
 * returns true, so null, undefined, and an absent property are equal, and the order of the keys does not matter.
 * Different kinds of values go in the order null, false, true, numbers, arrays, objects, strings. Two strings go by
 * their first different code unit, two arrays by their first different item, and two objects by the smallest key whose
 * values differ.
 * Throws when it compares a value that JSON cannot hold exactly, such as an object of a class, a function, or NaN,
 * with a value that is not identical (===) to it. A value that it skips, because it cannot change the order, gives no
 * error
 */
export function compareJsonLike(a: unknown, b: unknown): CompareResult {
  if (a === b) {
    return 0
  }
  if (typeof a === 'string' && typeof b === 'string') {
    return a < b ? -1 : 1
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return compareArrays(a, b)
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    return compareObjects(a, b)
  }
  return compareKinds(a, b)
}

type CompareResult = -1 | 0 | 1

function compareArrays(a: unknown[], b: unknown[]): CompareResult {
  const length = Math.min(a.length, b.length)
  for (let i = 0; i < length; i++) {
    const itemA = a[i]
    const itemB = b[i]
    // The check of identity repeats the first one of compareJsonLike, because without it here equal arrays of 8 numbers
    // took up to 27% longer
    const result = itemA === itemB ? 0 : compareJsonLike(itemA, itemB)
    if (result !== 0) {
      return result
    }
  }
  return a.length < b.length ? -1 : a.length > b.length ? 1 : 0
}

// The smallest key whose values differ decides, so the order of the keys does not matter. A missing key reads as null
function compareObjects(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
): CompareResult {
  let minKey: string | null = null
  let minKeyResult: CompareResult = 0
  for (const key in a) {
    if (
      (minKey == null || key < minKey) &&
      Object.prototype.hasOwnProperty.call(a, key)
    ) {
      const result = compareJsonLike(
        a[key],
        Object.prototype.hasOwnProperty.call(b, key) ? b[key] : null,
      )
      if (result !== 0) {
        minKey = key
        minKeyResult = result
      }
    }
  }
  // At a key that a lacks, a reads as null, which goes before every other value
  return hasMissingKeyBefore(a, b, minKey) ? -1 : minKeyResult
}

// Whether b holds a value other than null at a key that a lacks and that goes before minKey. A minKey of null sets no
// limit
function hasMissingKeyBefore(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
  minKey: string | null,
): boolean {
  for (const key in b) {
    if (
      (minKey == null || key < minKey) &&
      !Object.prototype.hasOwnProperty.call(a, key) &&
      Object.prototype.hasOwnProperty.call(b, key) &&
      compareJsonLike(null, b[key]) !== 0
    ) {
      return true
    }
  }
  return false
}
/* eslint-enable sonarjs/strings-comparison */

// Compares two numbers, or two values by the places of their kinds in the order
function compareKinds(a: unknown, b: unknown): CompareResult {
  checkJsonLike(a, 'compareJsonLike')
  checkJsonLike(b, 'compareJsonLike')
  if (typeof a === 'number' && typeof b === 'number') {
    return a < b ? -1 : 1
  }
  const rankA = getKindRank(a)
  const rankB = getKindRank(b)
  // The ranks are equal for null with undefined
  return rankA < rankB ? -1 : rankA > rankB ? 1 : 0
}

/* eslint-disable @typescript-eslint/no-magic-numbers -- The numbers are the places in the order, from the first to the
   last line */
function getKindRank(value: unknown): number {
  if (value == null) {
    return 0
  }
  if (typeof value === 'boolean') {
    return value ? 2 : 1
  }
  if (typeof value === 'number') {
    return 3
  }
  if (Array.isArray(value)) {
    return 4
  }
  return typeof value === 'object' ? 5 : 6
}
/* eslint-enable @typescript-eslint/no-magic-numbers */
