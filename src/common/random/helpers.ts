import { EMPTY_ARRAY } from 'src/common/constants'
import { getEnumValues } from 'src/common/object/getEnumValues'
import type { EnumOf, Obj } from 'src/common/types/common'
import type { Random } from './Random'

/**
 * A random number of the range that starts at from and ends before toExclusive. With one number, the range starts at 0
 * and ends before that number. Throws when the range is empty or infinite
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
  // When range is small relative to start, the sum can round up to end. Returning start in this case keeps the results
  // uniform: each result gets the sums that round to it on both sides, while no sum is less than start, so without this
  // case start would get half the share
  return value < end ? value : start
}

/**
 * Like randomFloat, but gives an integer, each one of the range with the same probability. The bounds must be integers.
 * A Random with a seed gives at most 2^32 different numbers, so of a range of more integers it reaches only a part
 */
export function randomInt(
  rnd: Random,
  from: number,
  toExclusive?: null | number,
): number {
  // With a fractional from, the result could lie below it, and with a fractional toExclusive, the largest integer would
  // get a smaller share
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
 * A random index of a list of weights: an index with the weight 2 comes twice as often as one with the weight 1, and
 * one with the weight 0 never. Returns -1 when there are no weights or all of them are 0.
 * In place of a list it takes the length and getWeight, which it calls up to twice for an index, so getWeight must give
 * the same weight again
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
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- EMPTY_ARRAY holds no items, and its type any makes it fit a list of any items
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
 * A random item of items, each one with the same probability. Throws when items is empty.
 * With remove, it takes the item out of items and puts the last item into its place, so the order of items changes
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
    // The overloads give remove to arrays alone
    const arr = items as T[]
    arr[index] = arr[length - 1]
    arr.length = length - 1
  }
  return item
}

/**
 * A list of count items, each one picked by randomItem from all items, so an item can come several times.
 * With remove, every pick takes its item out of items, so each item comes at most once, and it throws when items has
 * fewer than count items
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
    // The overloads give remove to arrays alone
    result.push(randomItem(rnd, items as T[], remove))
  }
  return result
}

/**
 * A random value of an enum, or of an object that replaces one, each one with the same probability. With predicate, only
 * the values count for which it returns true. Throws when no value is left
 */
export function randomEnum<EnumType extends Obj>(
  rnd: Random,
  enumType: EnumType,
  predicate?: null | ((value: EnumOf<EnumType>) => boolean),
): EnumOf<EnumType> {
  return randomItem(rnd, getEnumValues(enumType, { filter: predicate }))
}

/** Puts the items of array into a random order, each order with the same probability, and returns the same array */
export function arrayShuffle<T>(rnd: Random, array: T[]): T[] {
  for (let i = 1, len = array.length; i < len; i++) {
    const j = randomInt(rnd, 0, i + 1)
    const temp = array[i]
    array[i] = array[j]
    array[j] = temp
  }
  return array
}
