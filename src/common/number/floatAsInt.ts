/* eslint-disable @typescript-eslint/no-magic-numbers -- The numbers below are 10, the base of decimal numbers,
   0.5, the half between two integers, and 2 ** 51, which the comment of MAX_EXACT_INTEGER explains */

/**
 * Turns a number into the integer value * 10 ** decimals, so that a database can store it exactly. With 2 decimals,
 * 1.23 becomes 123. If the number has more decimals than that, it is rounded, and a half goes away from zero. So 1.005
 * becomes 101, and -1.005 becomes -101. Gives null for null and undefined.
 * Throws if the integer would be above 2251799813685247 (2 ** 51 - 1) or below -2251799813685247, because the rounding
 * of larger ones could be wrong by 1. Throws also for NaN, and for decimals that are no integer from 0 to 22
 */
export function floatAsInt(value: number, decimals: number): number
export function floatAsInt(
  value: number | null | undefined,
  decimals: number,
): number | null
export function floatAsInt(
  value: number | null | undefined,
  decimals: number,
): number | null {
  const unitsInOne = getUnitsInOne(decimals, 'floatAsInt')
  if (value == null) {
    return null
  }
  const magnitude = Math.abs(value)
  const floor = Math.floor(magnitude * unitsInOne)
  // The product can miss the half between two integers: 1.005 * 100 is 100.49999999999999. The division cannot, because
  // both of its numbers are exact, so 100.5 / 100 gives the same float as 1.005
  const integer = magnitude < (floor + 0.5) / unitsInOne ? floor : floor + 1
  // The negated comparison also rejects NaN
  if (!(integer <= MAX_EXACT_INTEGER)) {
    throw new Error(
      `[floatAsInt] value (${value}) with decimals (${decimals}) should give an integer from -${MAX_EXACT_INTEGER} to ${MAX_EXACT_INTEGER}`,
    )
  }
  // The negation of 0 would give -0
  return value < 0 ? 0 - integer : integer
}

/**
 * The reverse of floatAsInt. With 2 decimals, 123 becomes 1.23. For every result, floatAsInt with the same decimals
 * gives the same integer again. Gives null for null and undefined.
 * Throws for a value that is no integer from -2251799813685247 to 2251799813685247 (2 ** 51 - 1), and for decimals that
 * are no integer from 0 to 22
 */
export function intAsFloat(value: number, decimals: number): number
export function intAsFloat(
  value: number | null | undefined,
  decimals: number,
): number | null
export function intAsFloat(
  value: number | null | undefined,
  decimals: number,
): number | null {
  const unitsInOne = getUnitsInOne(decimals, 'intAsFloat')
  if (value == null) {
    return null
  }
  if (!Number.isInteger(value) || Math.abs(value) > MAX_EXACT_INTEGER) {
    throw new Error(
      `[intAsFloat] value (${value}) should be an integer from -${MAX_EXACT_INTEGER} to ${MAX_EXACT_INTEGER}`,
    )
  }
  // Both numbers are exact, so the division gives the float that is nearest to the result, as the literal 1.15 does,
  // while 115 * 0.01 gives 1.1500000000000001
  return value / unitsInOne
}

// Up to 2 ** 51, the division by 10 ** decimals gives a float of its own for each integer and for each half between
// two integers. Above it, an integer and the half after it can give one float, which rounds up to the next integer
const MAX_EXACT_INTEGER = 2 ** 51 - 1
// The largest power of 10 that a float holds exactly is 10 ** 22
const MAX_DECIMALS = 22

function getUnitsInOne(decimals: number, funcName: string): number {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > MAX_DECIMALS) {
    throw new Error(
      `[${funcName}] decimals (${decimals}) should be an integer from 0 to ${MAX_DECIMALS}`,
    )
  }
  return 10 ** decimals
}
