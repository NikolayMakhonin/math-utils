import { isPlainObject } from './isPlainObject'
import { checkJsonLike } from './checkJsonLike'

/**
 * Whether two values of JSON data are deeply equal, where null, undefined, and an absent property count as equal.
 * Throws when it compares a value that JSON cannot hold exactly, such as an object of a class, a function, or NaN,
 * with a value that is not identical (===) to it. The comparison ends at the first difference and gives no error for
 * such a value that comes later
 */
export function deepEqualJsonLike(a: unknown, b: unknown): boolean {
  if (a === b || (a == null && b == null)) {
    return true
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return deepEqualArrays(a, b)
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    return deepEqualObjects(a, b)
  }

  checkJsonLike(a, 'deepEqualJsonLike')
  checkJsonLike(b, 'deepEqualJsonLike')
  return false
}

function deepEqualArrays(a: unknown[], b: unknown[]): boolean {
  const { length } = a
  if (length !== b.length) {
    return false
  }

  for (let i = 0; i < length; i++) {
    const itemA = a[i]
    const itemB = b[i]
    // The function deepEqualJsonLike begins with the same check of itemA === itemB. But without the check here, equal
    // arrays of 8 numbers took 21 to 70% longer
    if (itemA !== itemB && !deepEqualJsonLike(itemA, itemB)) {
      return false
    }
  }

  return true
}

function deepEqualObjects(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
): boolean {
  for (const key in a) {
    if (
      Object.prototype.hasOwnProperty.call(a, key) &&
      !deepEqualJsonLike(
        a[key],
        Object.prototype.hasOwnProperty.call(b, key) ? b[key] : null,
      )
    ) {
      return false
    }
  }

  for (const key in b) {
    if (
      !Object.prototype.hasOwnProperty.call(a, key) &&
      Object.prototype.hasOwnProperty.call(b, key) &&
      !deepEqualJsonLike(null, b[key])
    ) {
      return false
    }
  }

  return true
}
