import { describe, it, expect } from 'vitest'
import { deepEqualJsonLike } from './deepEqualJsonLike'

describe('deepEqualJsonLike', () => {
  function test(a: unknown, b: unknown, expected: boolean) {
    expect(deepEqualJsonLike(a, b)).toBe(expected)
    // eslint-disable-next-line sonarjs/arguments-order -- the swapped order checks that the order changes no result
    expect(deepEqualJsonLike(b, a)).toBe(expected)
  }

  it('base', () => {
    test(null, null, true)
    test(undefined, undefined, true)
    test(null, undefined, true)
    test(null, 0, false)
    test(null, '', false)
    test(null, {}, false)
    test(0, 0, true)
    test(0, -0, true)
    test(0, 1, false)
    test(0, '0', false)
    test(0, {}, false)
    test('', '', true)
    test('', [], false)
    test('a', 'b', false)
    test(true, true, true)
    test(true, false, false)

    test([], [], true)
    test([], {}, false)
    test([], { length: 0 }, false)
    test([1], [1], true)
    test([1], [2], false)
    test([1], [1, 2], false)
    test([null], [undefined], true)
    test([[1, [2]]], [[1, [2]]], true)

    test({}, {}, true)
    test({ a: 1 }, { a: 1 }, true)
    test({ a: 1 }, { a: 2 }, false)
    test({ a: 1 }, { b: 1 }, false)
    test({ a: 1, b: 2 }, { b: 2, a: 1 }, true)
    test({ a: { b: [1, { c: 2 }] } }, { a: { b: [1, { c: 2 }] } }, true)
    test({ a: { b: [1, { c: 2 }] } }, { a: { b: [1, { c: 3 }] } }, false)
  })

  it('a property with the value null or undefined counts as an absent one', () => {
    test({ a: null }, {}, true)
    test({ a: undefined }, {}, true)
    test({ a: null }, { a: undefined }, true)
    test({ a: null }, { b: null }, true)
    test({ a: null }, { b: 1 }, false)
    test({ a: 1, b: null }, { a: 1 }, true)
    test({ a: 1, b: null }, { a: 1, c: 2 }, false)
  })

  it('compares no property that an object inherits from Object.prototype', () => {
    const objectPrototype = Object.prototype as { inherited?: unknown }
    objectPrototype.inherited = 1
    try {
      test({ a: 1 }, { a: 1 }, true)
      test({ inherited: 1 }, {}, false)
    } finally {
      delete objectPrototype.inherited
    }
  })

  it('finds a property that only one object has, also if this object has another one that is not enumerable', () => {
    const obj = { name: 'a', title: 'b' }
    Object.defineProperty(obj, 'id', { value: 1, enumerable: false })
    test({ name: 'a', id: 1 }, obj, false)
  })

  it('a value outside JSON identical to its counterpart is equal', () => {
    const date = new Date(1)
    test(date, date, true)
    test({ a: date }, { a: date }, true)
  })

  it('a value outside JSON after the first difference gives no error', () => {
    test([1, new Date(1)], [2, new Date(1)], false)
    test({ a: 1, b: new Date(1) }, { a: 2, b: new Date(1) }, false)
    test([new Date(1)], [], false)
  })

  it('errors', () => {
    function testError(a: unknown, b: unknown, description: string) {
      const error = new Error(
        `[deepEqualJsonLike] ${description} is not a JSON value`,
      )
      expect(() => deepEqualJsonLike(a, b)).toThrow(error)
      // eslint-disable-next-line sonarjs/arguments-order -- the swapped order checks that the order changes no result
      expect(() => deepEqualJsonLike(b, a)).toThrow(error)
    }

    testError(new Date(1), new Date(1), 'an object of class Date')
    testError({ a: new Date(1) }, { a: new Date(1) }, 'an object of class Date')
    testError({ a: new Date(1) }, {}, 'an object of class Date')
    testError(new Date(1), {}, 'an object of class Date')
    testError(new Date(1), [], 'an object of class Date')
    testError(new Map(), null, 'an object of class Map')
    testError(
      new (class {
        value = 1
      })(),
      null,
      'an object of a class without a name',
    )
    testError(NaN, 0, 'NaN')
    testError(NaN, NaN, 'NaN')
    testError(Infinity, 0, 'Infinity')
    testError(() => {}, 0, 'a function')
    testError(BigInt(1), 0, 'a bigint')
    testError(Symbol('s'), 0, 'a symbol')
  })

  it('compares the keys constructor and __proto__ like other keys, and takes objects without a prototype', () => {
    test(
      JSON.parse('{"constructor": 1}'),
      JSON.parse('{"constructor": 1}'),
      true,
    )
    test(
      JSON.parse('{"constructor": 1}'),
      JSON.parse('{"constructor": 2}'),
      false,
    )
    test(
      JSON.parse('{"__proto__": {"a": 1}}'),
      JSON.parse('{"__proto__": {"a": 1}}'),
      true,
    )
    test(
      JSON.parse('{"__proto__": {"a": 1}}'),
      JSON.parse('{"__proto__": {"a": 2}}'),
      false,
    )
    test(JSON.parse('{"__proto__": {"a": 1}}'), {}, false)
    test({ __proto__: null }, {}, true)
    test({ __proto__: null, a: 1 }, { a: 1 }, true)
  })
})
