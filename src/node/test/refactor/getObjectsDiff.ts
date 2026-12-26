import { isPlainObject } from 'src/common/object/isPlainObject'
import { setOwnProperty } from 'src/common/object/setOwnProperty'

export const DIFF_OLD = '-'
export const DIFF_NEW = '+'

/* eslint-disable @typescript-eslint/no-explicit-any -- The values and their differences have the form that the data of
   the caller gives them, and with unknown, every handler and every caller would need casts to read them */

/**
 * Gets two different values and their difference. Returns what takes the place of this difference, or null to drop the
 * difference
 */
export type ObjectsDiffHandler = (
  valueOld: any,
  valueNew: any,
  diff: any,
) => any

/**
 * Compares two JSON-like values. Gives null if they are equal, and their difference if they are not:
 * - for two plain objects, an object that holds the difference of each key whose values differ
 * - for two arrays, a list of the differences of the items at the same index, without the indexes
 * - for any other two values, `{ '-': valueOld, '+': valueNew }`, also for an array and an object
 *
 * A key or an item that only one of the two has counts as undefined in the other one. Objects of a class, such as a
 * Date, are equal only if they are the same object.
 * handleDiff gets each difference and can replace it. The differences inside a difference come first, so it gets the
 * outer one with their replacements
 */
export function getObjectsDiff(
  valueOld: unknown,
  valueNew: unknown,
  handleDiff?: null | ObjectsDiffHandler,
): any {
  if (valueOld === valueNew) {
    return null
  }
  const diff = getDiff(valueOld, valueNew, handleDiff)
  return diff && handleDiff ? handleDiff(valueOld, valueNew, diff) : diff
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function getDiff(
  valueOld: unknown,
  valueNew: unknown,
  handleDiff: undefined | null | ObjectsDiffHandler,
): object | null {
  if (Array.isArray(valueOld) && Array.isArray(valueNew)) {
    return getArraysDiff(valueOld, valueNew, handleDiff)
  }
  if (isPlainObject(valueOld) && isPlainObject(valueNew)) {
    return getPlainObjectsDiff(valueOld, valueNew, handleDiff)
  }
  return { [DIFF_OLD]: valueOld, [DIFF_NEW]: valueNew }
}

function getArraysDiff(
  valueOld: unknown[],
  valueNew: unknown[],
  handleDiff: undefined | null | ObjectsDiffHandler,
): unknown[] | null {
  const diffs: unknown[] = []
  const len = Math.max(valueOld.length, valueNew.length)
  for (let i = 0; i < len; i++) {
    const diff: unknown = getObjectsDiff(valueOld[i], valueNew[i], handleDiff)
    if (diff != null) {
      diffs.push(diff)
    }
  }
  return diffs.length > 0 ? diffs : null
}

function getPlainObjectsDiff(
  valueOld: Record<string, unknown>,
  valueNew: Record<string, unknown>,
  handleDiff: undefined | null | ObjectsDiffHandler,
): Record<string, unknown> | null {
  let diffs: Record<string, unknown> | null = null
  const keys = Object.keys({ ...valueOld, ...valueNew })
  for (let i = 0, len = keys.length; i < len; i++) {
    const key = keys[i]
    const diff: unknown = getObjectsDiff(
      getOwnProperty(valueOld, key),
      getOwnProperty(valueNew, key),
      handleDiff,
    )
    if (diff != null) {
      diffs ??= {}
      setOwnProperty(diffs, key, diff)
    }
  }
  return diffs
}

/** Gives undefined for a key that obj does not have itself, also if obj inherits it, such as toString */
function getOwnProperty(obj: Record<string, unknown>, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined
}
