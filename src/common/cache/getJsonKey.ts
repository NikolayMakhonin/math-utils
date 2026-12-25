import {
  getNormalizedObject,
  type GetNormalizedObjectOptions,
} from 'src/common/object'

/**
 * Like JSON.stringify, but equal values give the same text, so the text can serve as the key of a value. The order of
 * the properties of an object does not change the text. A property with the value null or undefined is left out, and
 * undefined anywhere else counts as null.
 * Throws for a value that JSON cannot hold exactly, such as an object of a class, a function, or NaN
 */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- With the type argument in getJsonKey<Request>(value), a caller makes the compiler refuse a value of another type
export function getJsonKey<T>(value: T): string {
  const normalized = getNormalizedObject(value, NORMALIZE_OPTIONS)
  return JSON.stringify(normalized ?? null)
}

const NORMALIZE_OPTIONS: GetNormalizedObjectOptions = { sortKeys: true }
