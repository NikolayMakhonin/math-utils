import { deepEqualJsonLike } from './deepEqualJsonLike'

/**
 * Like deepEqualJsonLike, but for two Maps whose values are JSON data. A key with a null or undefined value counts as
 * an absent key. For a value that JSON cannot hold exactly, it throws in the same cases as deepEqualJsonLike.
 * The keys are compared as Map compares them, so an object equals only itself as a key.
 * In place of a Map, null and undefined are equal to each other, but not to an empty Map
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
  // The larger map goes first, because it holds a key that the smaller one lacks. The loop below ends at this key,
  // unless its value is null
  if (a.size < b.size) {
    return deepEqualJsonLikeMap(b, a)
  }

  // How many keys of `a` have an equal value in `b`. A key with a null value is not counted, because `b` can lack it
  let equalCount = 0
  for (const [key, value] of a) {
    if (!deepEqualJsonLike(value, b.get(key))) {
      return false
    }
    if (value != null) {
      equalCount++
    }
  }
  // If equalCount is b.size, `a` has every key of `b`, so nothing is left to compare
  return equalCount === b.size || deepEqualMissingKeys(a, b)
}

// Compares with null the values of `b` at the keys that `a` lacks, because an absent key counts as a null value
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
