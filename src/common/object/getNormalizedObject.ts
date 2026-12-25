import { isPlainObject } from './isPlainObject'
import { setOwnProperty } from './setOwnProperty'
import { checkJsonLike } from './checkJsonLike'

/**
 * Like structuredClone for JSON data, but a property with a null or undefined value is left out, because it equals
 * an absent one. An array keeps its null and undefined items.
 * Throws for a value that JSON cannot hold exactly, such as an object of a class, a function, or NaN
 */
export function getNormalizedObject<T>(
  value: T,
  options?: null | GetNormalizedObjectOptions,
): T {
  if (Array.isArray(value)) {
    // With a lambda that captures options in place of getNormalizedItem, a call took up to 33% longer, also a call with
    // a text, which never comes to this line. The reason is that V8 allocates an object for the captured parameters at
    // the start of every call
    return value.map(getNormalizedItem, options) as T
  }
  if (!isPlainObject(value)) {
    checkJsonLike(value, 'getNormalizedObject')
    return value
  }

  const keys = Object.keys(value)
  if (options?.sortKeys) {
    sortKeys(keys)
  }
  const result: Record<string, unknown> = {}
  for (let i = 0, len = keys.length; i < len; i++) {
    const key = keys[i]
    const item = value[key]
    if (item != null) {
      setOwnProperty(result, key, getNormalizedObject(item, options))
    }
  }
  return result as T
}

export type GetNormalizedObjectOptions = {
  /** Sorts the keys of plain objects, so that equal data gives copies with the same JSON text */
  sortKeys?: null | boolean
}

function getNormalizedItem(
  this: null | undefined | GetNormalizedObjectOptions,
  item: unknown,
): unknown {
  return getNormalizedObject(item, this)
}

/** Like keys.sort(), but faster on a short list */
/* eslint-disable sonarjs/no-alphabetical-sort, sonarjs/strings-comparison -- The order of the code units is the same in
   every environment, while localeCompare, which the first rule asks for, orders by the locale, so equal data would get
   different JSON texts */
function sortKeys(keys: string[]): void {
  const len = keys.length
  if (len > INSERTION_SORT_KEYS_MAX) {
    keys.sort()
    return
  }
  // An insertion sort. With keys.sort() in its place, getNormalizedObject took 1.5 to 1.6 times as long on an object
  // of 4 keys, and allocated 1032 bytes in place of 152
  for (let i = 1; i < len; i++) {
    const key = keys[i]
    let j = i
    while (j > 0 && keys[j - 1] > key) {
      keys[j] = keys[j - 1]
      j--
    }
    keys[j] = key
  }
}
/* eslint-enable sonarjs/no-alphabetical-sort, sonarjs/strings-comparison */

// The insertion sort is slowest on keys in the reverse order. On up to 7 such keys, it was not slower than keys.sort().
// On 8 such keys that share a long beginning, getNormalizedObject took 7 to 14% longer than with keys.sort()
const INSERTION_SORT_KEYS_MAX = 7
