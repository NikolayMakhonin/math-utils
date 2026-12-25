import { describe, it, expect } from 'vitest'
import { isNotNullish, isNullish } from './isNullish'

describe('isNullish', () => {
  function test(value: unknown, expected: boolean) {
    expect(isNullish(value)).toBe(expected)
    expect(isNotNullish(value)).toBe(!expected)
  }

  it('base', () => {
    test(null, true)
    test(undefined, true)
    test(0, false)
    test('', false)
    test(false, false)
    test(NaN, false)
    test({}, false)
  })

  it('with the type argument string, takes a value of the type string or null', () => {
    function testWithTypeArgument(value: string | null, expected: boolean) {
      expect(isNullish<string>(value)).toBe(expected)
      expect(isNotNullish<string>(value)).toBe(!expected)
    }
    testWithTypeArgument(null, true)
    testWithTypeArgument('text', false)
  })

  it('isNotNullish narrows a value of a generic type to its type without null and undefined', () => {
    function findNotNullish<Value>(
      values: readonly Value[],
    ): NonNullable<Value> | undefined {
      for (const value of values) {
        if (isNotNullish(value)) {
          return value
        }
      }
      return undefined
    }
    expect(findNotNullish([null, undefined, 0, 1])).toBe(0)
  })
})
