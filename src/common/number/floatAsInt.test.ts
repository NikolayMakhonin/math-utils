import { describe, it, expect, expectTypeOf } from 'vitest'
import { Random } from 'src/common/random/Random'
import { randomBoolean, randomInt } from 'src/common/random/helpers'
import { floatAsInt, intAsFloat } from './floatAsInt'

const MAX_EXACT_INTEGER = 2 ** 51 - 1

describe('floatAsInt', () => {
  function test(value: number, decimals: number, expected: number) {
    // The arguments show in the message which call failed
    expect([value, decimals, floatAsInt(value, decimals)]).toEqual([
      value,
      decimals,
      expected,
    ])
  }

  function testError(value: number | null, decimals: number, message: string) {
    expect(() => floatAsInt(value, decimals)).toThrow(new Error(message))
  }

  it('base', () => {
    test(0, 0, 0)
    test(0, 2, 0)
    test(1, 0, 1)
    test(1, 2, 100)
    test(1.2, 2, 120)
    test(1.23, 2, 123)
    test(-1.23, 2, -123)
    // The product with 100 is 114.99999999999999, 28.999999999999996, and 7.000000000000001
    test(1.15, 2, 115)
    test(0.29, 2, 29)
    test(0.07, 2, 7)
    test(1e-22, 22, 1)
  })

  it('rounds a value with more decimals, a half away from zero', () => {
    test(1.004, 2, 100)
    test(1.005, 2, 101)
    test(1.006, 2, 101)
    test(-1.004, 2, -100)
    test(-1.005, 2, -101)
    test(-1.006, 2, -101)
    // The float before 1.005
    test(1.0049999999999997, 2, 100)
    test(0.1 + 0.2, 2, 30)
    test(0.4, 0, 0)
    test(0.5, 0, 1)
    test(-0.5, 0, -1)
    test(1e-7, 2, 0)
    test(1.5e-7, 7, 2)
  })

  it('gives 0 without a sign', () => {
    expect(floatAsInt(-0, 2)).toBe(0)
    expect(floatAsInt(-0.4, 0)).toBe(0)
  })

  it('is exact up to the largest integers that it allows', () => {
    test(MAX_EXACT_INTEGER, 0, MAX_EXACT_INTEGER)
    test(22517998136852.47, 2, MAX_EXACT_INTEGER)
    test(-22517998136852.47, 2, -MAX_EXACT_INTEGER)
    // A date in milliseconds whose three decimals are microseconds
    test(1766630000123.456, 3, 1766630000123456)
  })

  it('gives the results of exact arithmetic', () => {
    const rnd = new Random(1)
    for (let i = 0; i < 5000; i++) {
      const value = Number(
        `${randomIntegerOfDigits(rnd, randomInt(rnd, 1, 16))}e-${randomInt(rnd, 0, 25)}`,
      )
      const decimals = randomInt(rnd, 0, 23)
      const expected = floatAsIntExactly(value, decimals)
      if (Math.abs(expected) <= MAX_EXACT_INTEGER) {
        test(value, decimals, expected)
      } else {
        expect(() => floatAsInt(value, decimals)).toThrow(
          'should give an integer from',
        )
      }

      // A result of a calculation, with up to 17 digits
      const product = rnd.next() * 1000
      const productDecimals = randomInt(rnd, 0, 12)
      test(
        product,
        productDecimals,
        floatAsIntExactly(product, productDecimals),
      )
    }
  })

  it('gives null for null and undefined, and its type allows null only then', () => {
    expect(floatAsInt(null, 2)).toBeNull()
    expect(floatAsInt(undefined, 2)).toBeNull()
    expectTypeOf(floatAsInt(1.23, 2)).toEqualTypeOf<number>()
    expectTypeOf(floatAsInt(null as number | null, 2)).toEqualTypeOf<
      number | null
    >()
  })

  it('errors', () => {
    for (const value of [
      NaN,
      Infinity,
      -Infinity,
      22517998136852.48,
      -22517998136852.48,
      // Rounds to 2 ** 51
      22517998136852.477,
    ]) {
      testError(
        value,
        2,
        `[floatAsInt] value (${value}) with decimals (2) should give an integer from -2251799813685247 to 2251799813685247`,
      )
    }
    for (const decimals of [-1, 1.5, 23, NaN, Infinity]) {
      const message = `[floatAsInt] decimals (${decimals}) should be an integer from 0 to 22`
      testError(1, decimals, message)
      // Wrong decimals are an error also where the value is missing
      testError(null, decimals, message)
    }
  })
})

describe('intAsFloat', () => {
  function test(value: number, decimals: number, expected: number) {
    expect([value, decimals, intAsFloat(value, decimals)]).toEqual([
      value,
      decimals,
      expected,
    ])
    // The way back
    expect([expected, decimals, floatAsInt(expected, decimals)]).toEqual([
      expected,
      decimals,
      value,
    ])
  }

  function testError(value: number | null, decimals: number, message: string) {
    expect(() => intAsFloat(value, decimals)).toThrow(new Error(message))
  }

  it('base', () => {
    test(0, 0, 0)
    test(0, 2, 0)
    test(1, 0, 1)
    test(123, 2, 1.23)
    test(-123, 2, -1.23)
    // The product with 0.01 is 1.1500000000000001
    test(115, 2, 1.15)
    test(MAX_EXACT_INTEGER, 2, 22517998136852.47)
    test(-MAX_EXACT_INTEGER, 2, -22517998136852.47)
  })

  it('is exact with every allowed count of decimals', () => {
    for (let decimals = 0; decimals <= 22; decimals++) {
      test(1, decimals, Number(`1e-${decimals}`))
      for (let i = 0; i < 20; i++) {
        const value = MAX_EXACT_INTEGER - i
        test(value, decimals, Number(`${value}e-${decimals}`))
      }
    }
  })

  it('gives the same float as the text of the decimal number, such as 1.23 for 123 with 2 decimals', () => {
    const rnd = new Random(2)
    for (let i = 0; i < 5000; i++) {
      const value =
        randomIntegerOfDigits(rnd, randomInt(rnd, 1, 17)) %
        (MAX_EXACT_INTEGER + 1)
      const decimals = randomInt(rnd, 0, 23)
      test(value, decimals, Number(`${value}e-${decimals}`))
    }
  })

  it('gives null for null and undefined, and its type allows null only then', () => {
    expect(intAsFloat(null, 2)).toBeNull()
    expect(intAsFloat(undefined, 2)).toBeNull()
    expectTypeOf(intAsFloat(123, 2)).toEqualTypeOf<number>()
    expectTypeOf(intAsFloat(null as number | null, 2)).toEqualTypeOf<
      number | null
    >()
  })

  it('errors', () => {
    for (const value of [
      1.5,
      NaN,
      Infinity,
      -Infinity,
      MAX_EXACT_INTEGER + 1,
      -MAX_EXACT_INTEGER - 1,
      2 * MAX_EXACT_INTEGER,
    ]) {
      testError(
        value,
        2,
        `[intAsFloat] value (${value}) should be an integer from -2251799813685247 to 2251799813685247`,
      )
    }
    for (const decimals of [-1, 1.5, 23, NaN, Infinity]) {
      const message = `[intAsFloat] decimals (${decimals}) should be an integer from 0 to 22`
      testError(1, decimals, message)
      testError(null, decimals, message)
    }
  })
})

/** Gives an integer of the given count of digits with a random sign */
function randomIntegerOfDigits(rnd: Random, count: number): number {
  let value = randomInt(rnd, 1, 10)
  for (let i = 1; i < count; i++) {
    value = value * 10 + randomInt(rnd, 0, 10)
  }
  return randomBoolean(rnd) ? value : -value
}

/**
 * Does what floatAsInt has to do, but in a slow and exact way. It takes the digits of `value` from its text and
 * calculates with them by BigInt
 */
function floatAsIntExactly(value: number, decimals: number): number {
  const [text, exponent = '0'] = String(Math.abs(value)).split('e')
  const [integer, fraction = ''] = text.split('.')
  const digits = BigInt(integer + fraction)
  const shift = Number(exponent) - fraction.length + decimals
  const divisor = 10n ** BigInt(Math.max(-shift, 0))
  const product = digits * 10n ** BigInt(Math.max(shift, 0))
  const result = Number((product * 2n + divisor) / (divisor * 2n))
  // The negation of 0 would give -0
  return value < 0 ? 0 - result : result
}
