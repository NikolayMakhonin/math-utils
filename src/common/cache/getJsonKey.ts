import {
  getNormalizedObject,
  type GetNormalizedObjectOptions,
} from 'src/common/object'

/**
 * Like JSON.stringify, but the order of the keys of plain objects does not change the text,
 * undefined gives the text of null, and a property with a null or undefined value
 * gives the text of an absent property, so equal JSON-like values get one key.
 * Throws for a value that JSON cannot hold exactly, such as an object of a class, a function, or NaN
 */
export function getJsonKey<T>(obj: T) {
  obj = getNormalizedObject(obj, NORMALIZE_OPTIONS)
  return JSON.stringify(obj ?? null)
}

const NORMALIZE_OPTIONS: GetNormalizedObjectOptions = { sortKeys: true }
