import { EMPTY_ARRAY } from 'src/common/constants'
import { getEnumValues } from 'src/common/object/getEnumValues'
import type { EnumOf, Obj } from 'src/common/types/common'
import type { Random } from './Random'

/**
 * Gives a random number that is at least `from` and below `toExclusive`. If toExclusive is missing, the only number is
 * the upper end: randomFloat(rnd, 5) gives a number that is at least 0 and below 5. Throws if the range is empty or
 * infinite
 */
export function randomFloat(
  rnd: Random,
  from: number,
  toExclusive?: null | number,
): number {
  const start = toExclusive == null ? 0 : from
  const end = toExclusive ?? from
  const range = end - start
  // The negated comparison also rejects NaN
  if (!(range > 0 && range < Infinity)) {
    throw new Error(
      `[random][randomFloat] toExclusive (${end}) - from (${start}) must be a finite number > 0`,
    )
  }
  const value = rnd.next() * range + start
  // If `range` is small compared with `start`, the sum can be rounded up to `end`, which the function must not give. It
  // gives `start` then, because this keeps all results equally likely. Every other result gets the sums that are
  // rounded up and down to it. No sum lies below `start`, so `start` gets only those rounded down, which are half as
  // many
  return value < end ? value : start
}

/**
 * Like randomFloat, but gives an integer, each one of the range with the same probability. The ends of the range must
 * be integers. A Random with a seed gives at most 2^32 different numbers. So if the range has more than 2^32 integers,
 * some of them never come
 */
export function randomInt(
  rnd: Random,
  from: number,
  toExclusive?: null | number,
): number {
  // If `from` were a fraction, the result could lie below it. If `toExclusive` were a fraction, the largest integer
  // would come less often than the others
  if (
    !Number.isInteger(from) ||
    (toExclusive != null && !Number.isInteger(toExclusive))
  ) {
    throw new Error(
      `[random][randomInt] from (${from}) and toExclusive (${toExclusive}) must be integers`,
    )
  }
  return Math.floor(randomFloat(rnd, from, toExclusive))
}

const TRUE_PROBABILITY_DEFAULT = 0.5

/** Gives true with the probability trueProbability, a number from 0 to 1. Default: 0.5 */
export function randomBoolean(
  rnd: Random,
  trueProbability?: null | number,
): boolean {
  const probability = trueProbability ?? TRUE_PROBABILITY_DEFAULT
  // The negated comparison also rejects NaN
  if (!(probability >= 0 && probability <= 1)) {
    throw new Error(
      `[random][randomBoolean] trueProbability (${trueProbability}) must be from 0 to 1`,
    )
  }
  return rnd.next() < probability
}

/**
 * Gives a random index of the list `weights`. An index with the weight 2 comes twice as often as one with the weight 1,
 * and an index with the weight 0 never comes. Gives -1 if the list is empty or if all weights are 0.
 * In place of a list, a caller can pass its length and a function getWeight that gives the weight of an index. For one
 * index, getWeight can be called twice and has to give the same weight both times
 */
export function randomIndexWeighted(
  rnd: Random,
  weights: readonly number[],
): number
export function randomIndexWeighted(
  rnd: Random,
  length: number,
  getWeight: (index: number) => number,
): number
export function randomIndexWeighted(
  rnd: Random,
  lengthOrWeights: number | readonly number[],
  getWeight?: null | ((index: number) => number),
): number {
  const isLength = typeof lengthOrWeights === 'number'
  const length = isLength ? lengthOrWeights : lengthOrWeights.length
  // With a length, getWeight gives the weights in place of the list
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- The type of EMPTY_ARRAY is any[], so that it fits every type of array. It holds no items, so no item can have a wrong type
  const weights: readonly number[] = isLength ? EMPTY_ARRAY : lengthOrWeights
  const totalWeight = calcTotalWeight(length, weights, getWeight)
  if (totalWeight === 0) {
    return -1
  }

  const value = randomFloat(rnd, totalWeight)
  let sum = 0
  for (let i = 0; i < length; i++) {
    // The sums repeat those of calcTotalWeight, so the last one equals totalWeight, which is above value. An index with
    // the weight 0 leaves the sum as it is, so the loop never ends at it
    sum += getWeight ? getWeight(i) : weights[i]
    if (value < sum) {
      return i
    }
  }
  throw new Error(
    '[random][randomIndexWeighted] getWeight must give the same weight for an index at every call',
  )
}

function calcTotalWeight(
  length: number,
  weights: readonly number[],
  getWeight: undefined | null | ((index: number) => number),
): number {
  if (!(Number.isInteger(length) && length >= 0)) {
    throw new Error(
      `[random][randomIndexWeighted] length (${length}) must be an integer >= 0`,
    )
  }
  let totalWeight = 0
  for (let i = 0; i < length; i++) {
    const weight = getWeight ? getWeight(i) : weights[i]
    // The negated comparison also rejects NaN
    if (!(weight >= 0 && weight < Infinity)) {
      throw new Error(
        `[random][randomIndexWeighted] weight (${weight}) of index ${i} must be a finite number >= 0`,
      )
    }
    totalWeight += weight
  }
  return totalWeight
}

/**
 * Gives a random item of the list `items`, each one with the same probability. Throws if the list is empty.
 * With `remove`, it takes the item out of the list and puts the last item into its place, so the order of the list
 * changes
 */
export function randomItem<T>(
  rnd: Random,
  items: ArrayLike<T>,
  remove?: null | false,
): T
export function randomItem<T>(
  rnd: Random,
  items: T[],
  remove?: null | boolean,
): T
export function randomItem<T>(
  rnd: Random,
  items: ArrayLike<T>,
  remove?: null | boolean,
): T {
  const { length } = items
  if (length === 0) {
    throw new Error('[random][randomItem] items is empty')
  }
  const index = randomInt(rnd, length)
  const item = items[index]
  if (remove) {
    // By the overloads, `remove` can only be true if `items` is an array
    const arr = items as T[]
    arr[index] = arr[length - 1]
    arr.length = length - 1
  }
  return item
}

/**
 * Gives a new list of `count` items. The function randomItem picks each of them from the whole list `items`, so an item
 * can come several times.
 * With `remove`, every pick takes its item out of the list `items`, so an item comes at most once. Then it throws if
 * the list has fewer than `count` items
 */
export function randomItems<T>(
  rnd: Random,
  items: ArrayLike<T>,
  count: number,
  remove?: null | false,
): T[]
export function randomItems<T>(
  rnd: Random,
  items: T[],
  count: number,
  remove?: null | boolean,
): T[]
export function randomItems<T>(
  rnd: Random,
  items: ArrayLike<T>,
  count: number,
  remove?: null | boolean,
): T[] {
  if (!(Number.isInteger(count) && count >= 0)) {
    throw new Error(
      `[random][randomItems] count (${count}) must be an integer >= 0`,
    )
  }
  const result: T[] = []
  for (let i = 0; i < count; i++) {
    // By the overloads, `remove` can only be true if `items` is an array
    result.push(randomItem(rnd, items as T[], remove))
  }
  return result
}

/**
 * A random value of an enum, or of an object that replaces one, each one with the same probability. With predicate,
 * only the values count for which it returns true. Throws when no value is left
 */
export function randomEnum<EnumType extends Obj>(
  rnd: Random,
  enumType: EnumType,
  predicate?: null | ((value: EnumOf<EnumType>) => boolean),
): EnumOf<EnumType> {
  return randomItem(rnd, getEnumValues(enumType, { filter: predicate }))
}

/** Puts the items of `array` into a random order, each order with the same probability, and returns the same array */
export function arrayShuffle<T>(rnd: Random, array: T[]): T[] {
  for (let i = 1, len = array.length; i < len; i++) {
    const j = randomInt(rnd, 0, i + 1)
    const temp = array[i]
    array[i] = array[j]
    array[j] = temp
  }
  return array
}
