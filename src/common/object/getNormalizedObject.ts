import { isPlainObject } from './isPlainObject'
import { setOwnProperty } from './setOwnProperty'
import { checkJsonLike } from './checkJsonLike'

// TODO: Add options, disable sort by default
/**
 * Like structuredClone for JSON data, but equal data gives copies with the same JSON text: the keys of plain objects
 * are sorted, and a property with a null or undefined value is left out, because it equals an absent one. An array
 * keeps its null and undefined items.
 * Throws for a value that JSON cannot hold exactly, such as an object of a class, a function, or NaN
 */
export function getNormalizedObject<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(getNormalizedObject) as T
  }
  if (!isPlainObject(value)) {
    checkJsonLike(value, 'getNormalizedObject')
    return value
  }

  const keys = Object.keys(value)
  sortKeys(keys)
  const result: Record<string, unknown> = {}
  for (let i = 0, len = keys.length; i < len; i++) {
    const key = keys[i]
    const item = value[key]
    if (item != null) {
      setOwnProperty(result, key, getNormalizedObject(item))
    }
  }
  return result as T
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

// The longest list on which the insertion was not slower than keys.sort() in the reverse order, its worst case. On 8
// keys that share a long start, getNormalizedObject took 7 to 14% longer in that order
const INSERTION_SORT_KEYS_MAX = 7
