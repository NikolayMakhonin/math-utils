import { describe, it, expect } from 'vitest'
import { max, min, minMax } from './minMax'

type NumberOrNull = number | null | undefined

describe('minMax', () => {
  function test(
    value: NumberOrNull,
    _min: NumberOrNull,
    _max: NumberOrNull,
    expected: NumberOrNull,
  ) {
    expect(minMax(value, _min, _max)).toBe(expected)
  }

  it('base', () => {
    test(null, null, null, null)
    test(undefined, undefined, undefined, undefined)
    test(5, null, null, 5)

    test(-5, 0, null, 0)
    test(0, 0, null, 0)
    test(5, 0, null, 5)
    test(null, 0, null, 0)

    test(5, null, 10, 5)
    test(10, null, 10, 10)
    test(15, null, 10, 10)
    test(null, null, 10, 10)

    test(-5, 0, 10, 0)
    test(0, 0, 10, 0)
    test(5, 0, 10, 5)
    test(10, 0, 10, 10)
    test(15, 0, 10, 10)
    test(null, 5, 10, 5)
    test(-0.5, -1, 1, -0.5)
    test(5, 10, 10, 10)
    test(5, -Infinity, Infinity, 5)
    // As Math.max, which takes 0 for larger than -0
    test(-0, 0, 10, 0)
  })

  it('errors', () => {
    function testError(
      value: NumberOrNull,
      _min: NumberOrNull,
      _max: NumberOrNull,
      message: string,
    ) {
      expect(() => minMax(value, _min, _max)).toThrow(
        new Error(`[minMax] ${message}`),
      )
    }

    testError(NaN, 0, 10, 'value should not be NaN')
    testError(NaN, null, null, 'value should not be NaN')
    testError(5, NaN, 10, 'min (NaN) should be <= max (10)')
    testError(5, 0, NaN, 'min (0) should be <= max (NaN)')
    testError(null, NaN, null, 'min (NaN) should be <= max (null)')
    testError(null, null, NaN, 'min (null) should be <= max (NaN)')
    testError(5, 10, 0, 'min (10) should be <= max (0)')
    testError(null, 0, -1, 'min (0) should be <= max (-1)')
  })
})

describe('min', () => {
  function test(a: NumberOrNull, b: NumberOrNull, expected: NumberOrNull) {
    expect(min(a, b)).toBe(expected)
    // eslint-disable-next-line sonarjs/arguments-order -- the swapped order checks that the order changes no result
    expect(min(b, a)).toBe(expected)
  }

  it('base', () => {
    test(null, null, null)
    test(undefined, undefined, undefined)
    test(null, 5, 5)
    test(undefined, 5, 5)
    test(3, 5, 3)
    test(-Infinity, 3, -Infinity)
    test(-0, 0, -0)
  })

  it('errors', () => {
    function testError(a: NumberOrNull, b: NumberOrNull) {
      expect(() => min(a, b)).toThrow(
        new Error(`[min] a (${a}) and b (${b}) should not be NaN`),
      )
    }

    testError(NaN, 5)
    testError(5, NaN)
    testError(NaN, null)
    testError(null, NaN)
  })
})

describe('max', () => {
  function test(a: NumberOrNull, b: NumberOrNull, expected: NumberOrNull) {
    expect(max(a, b)).toBe(expected)
    // eslint-disable-next-line sonarjs/arguments-order -- the swapped order checks that the order changes no result
    expect(max(b, a)).toBe(expected)
  }

  it('base', () => {
    test(null, null, null)
    test(undefined, undefined, undefined)
    test(null, 5, 5)
    test(undefined, 5, 5)
    test(3, 5, 5)
    test(Infinity, 3, Infinity)
    test(-0, 0, 0)
  })

  it('errors', () => {
    function testError(a: NumberOrNull, b: NumberOrNull) {
      expect(() => max(a, b)).toThrow(
        new Error(`[max] a (${a}) and b (${b}) should not be NaN`),
      )
    }

    testError(NaN, 5)
    testError(5, NaN)
    testError(NaN, null)
    testError(null, NaN)
  })
})
