import { deepEqualJsonLike } from './deepEqualJsonLike'

/**
 * Like deepEqualJsonLike, but for two Maps whose values are JSON data. A key with a null or undefined value counts as
 * an absent key, and a value that JSON cannot hold exactly throws in the same cases.
 * The keys are compared as Map compares them, so an object equals only itself as a key
 */
export function deepEqualJsonLikeMap<Key, Value>(
  a: ReadonlyMap<Key, Value> | null | undefined,
  b: ReadonlyMap<Key, Value> | null | undefined,
): boolean {
  if (a == null || b == null) {
    return a == null && b == null
  }
  if (a === b) {
    return true
  }
  // The larger map goes first. It holds a key that the other map lacks, and the loop ends at this key, unless its value
  // is null
  if (a.size < b.size) {
    return deepEqualJsonLikeMap(b, a)
  }

  // The values of a that have an equal one in b. A null value is left out, because b can lack its key
  let equalCount = 0
  for (const [key, value] of a) {
    if (!deepEqualJsonLike(value, b.get(key))) {
      return false
    }
    if (value != null) {
      equalCount++
    }
  }
  // A count equal to b.size leaves no key in b that a lacks
  return equalCount === b.size || deepEqualMissingKeys(a, b)
}

// Compares the values of b at the keys that a lacks with null, because an absent key counts as a null value
function deepEqualMissingKeys<Key, Value>(
  a: ReadonlyMap<Key, Value>,
  b: ReadonlyMap<Key, Value>,
): boolean {
  for (const key of b.keys()) {
    if (!a.has(key) && !deepEqualJsonLike(null, b.get(key))) {
      return false
    }
  }
  return true
}
