import { describe, it, expect } from 'vitest'
import { compareJsonLike } from './compareJsonLike'
import { deepEqualJsonLike } from './deepEqualJsonLike'

describe('compareJsonLike', () => {
  function test(a: unknown, b: unknown, expected: -1 | 0 | 1) {
    expect(compareJsonLike(a, b)).toBe(expected)
    // eslint-disable-next-line sonarjs/arguments-order -- the swapped order checks that it turns the result around
    expect(compareJsonLike(b, a)).toBe(expected === 0 ? 0 : -expected)
    expect(deepEqualJsonLike(a, b)).toBe(expected === 0)
  }

  it('base', () => {
    test(null, null, 0)
    test(undefined, undefined, 0)
    test(null, undefined, 0)
    test(null, false, -1)
    test(null, 0, -1)
    test(null, '', -1)
    test(null, [], -1)
    test(null, {}, -1)

    test(false, false, 0)
    test(false, true, -1)
    test(true, 0, -1)
    test(0, 0, 0)
    test(0, 1, -1)
    test(-1, 0, -1)
    test(1, [], -1)
    test([], '', -1)
    test({}, '', -1)
    test('', '', 0)
    test('', 'a', -1)
    test('a', 'b', -1)
    test('b', 'ab', 1)

    test([], [], 0)
    test([], {}, -1)
    test([1], [1], 0)
    test([1], [2], -1)
    test([1], [1, 2], -1)
    test([2], [1, 2], 1)
    test([null], [undefined], 0)
    test([[1, [2]]], [[1, [2]]], 0)
    test([[1, [2]]], [[1, [3]]], -1)

    test({}, {}, 0)
    test({ a: 1 }, { a: 1 }, 0)
    test({ a: 1 }, { a: 2 }, -1)
    test({ a: 1 }, { b: 1 }, 1)
    test({ a: 1, b: 2 }, { b: 2, a: 1 }, 0)
    test({ a: 2, b: 1 }, { a: 1, b: 2 }, 1)
    test({ b: 1, a: 2 }, { a: 1, b: 2 }, 1)
    // The smallest key whose values differ, here `a`, decides, also if one of the objects lacks it
    test({ b: 2 }, { a: 1, b: 1 }, -1)
    test({ a: 2 }, { a: 1, b: 1 }, 1)
    test({ a: { b: [1, { c: 2 }] } }, { a: { b: [1, { c: 2 }] } }, 0)
    test({ a: { b: [1, { c: 2 }] } }, { a: { b: [1, { c: 3 }] } }, -1)
  })

  it('a property with the value null or undefined counts as an absent one', () => {
    test({ a: null }, {}, 0)
    test({ a: undefined }, {}, 0)
    test({ a: null }, { a: undefined }, 0)
    test({ a: null }, { b: null }, 0)
    test({ a: null }, { b: 1 }, -1)
    test({ a: 1, b: null }, { a: 1 }, 0)
    test({ a: 1, b: null }, { a: 1, c: 2 }, -1)
    test({ a: { b: null } }, { a: {} }, 0)
  })

  it('compares the keys constructor and __proto__ like other keys, and takes objects without a prototype', () => {
    test(JSON.parse('{"constructor": 1}'), JSON.parse('{"constructor": 1}'), 0)
    test(JSON.parse('{"constructor": 1}'), JSON.parse('{"constructor": 2}'), -1)
    test(JSON.parse('{"constructor": 1}'), {}, 1)
    test(
      JSON.parse('{"__proto__": {"a": 1}}'),
      JSON.parse('{"__proto__": {"a": 1}}'),
      0,
    )
    test(
      JSON.parse('{"__proto__": {"a": 1}}'),
      JSON.parse('{"__proto__": {"a": 2}}'),
      -1,
    )
    test(JSON.parse('{"__proto__": {"a": 1}}'), {}, 1)
    test({ __proto__: null }, {}, 0)
    test({ __proto__: null, a: 1 }, { a: 1 }, 0)
  })

  it('sorts values of every kind', () => {
    const sorted = [
      null,
      false,
      true,
      -1,
      0,
      1.5,
      10,
      [],
      [1],
      [1, 2],
      [2],
      {},
      { b: 1 },
      { a: 1 },
      { a: 1, b: 1 },
      '',
      'B',
      'a',
      'b',
    ]
    const values = [...sorted].reverse()
    values.sort(compareJsonLike)
    expect(values).toEqual(sorted)
  })

  it('compares no property that an object inherits from Object.prototype', () => {
    const objectPrototype = Object.prototype as { inherited?: unknown }
    objectPrototype.inherited = 1
    try {
      test({ a: 1 }, { a: 1 }, 0)
      test({ inherited: 1 }, {}, 1)
    } finally {
      delete objectPrototype.inherited
    }
  })

  it('a value outside JSON after the first difference gives no error', () => {
    test([1, new Date(1)], [2, new Date(1)], -1)
    test({ a: 1, b: new Date(1) }, { a: 2, b: new Date(1) }, -1)
    test([new Date(1)], [], 1)
  })

  it('a value outside JSON identical to its counterpart compares as 0', () => {
    const date = new Date(1)
    test(date, date, 0)
    test({ a: date }, { a: date }, 0)
  })

  it('errors', () => {
    function testError(a: unknown, b: unknown, description: string) {
      const error = new Error(
        `[compareJsonLike] ${description} is not a JSON value`,
      )
      expect(() => compareJsonLike(a, b)).toThrow(error)
      // eslint-disable-next-line sonarjs/arguments-order -- the swapped order checks that the order changes no error
      expect(() => compareJsonLike(b, a)).toThrow(error)
    }

    testError(NaN, 0, 'NaN')
    testError(NaN, NaN, 'NaN')
    testError({ a: NaN }, { a: 0 }, 'NaN')
    testError(Infinity, 0, 'Infinity')
    testError(new Date(1), new Date(1), 'an object of class Date')
    testError(new Date(1), {}, 'an object of class Date')
    testError(new Date(1), [], 'an object of class Date')
    testError({ a: new Date(1) }, { a: {} }, 'an object of class Date')
    testError({ a: new Date(1) }, {}, 'an object of class Date')
    testError(new Map(), null, 'an object of class Map')
    testError(() => {}, 'a', 'a function')
    testError(Symbol('s'), null, 'a symbol')
    testError(BigInt(1), BigInt(2), 'a bigint')
  })
})
