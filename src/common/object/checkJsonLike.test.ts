import { describe, expect, it } from 'vitest'
import { checkJsonLike } from './checkJsonLike'

describe('checkJsonLike', () => {
  // Null where the value passes, otherwise the description of the value in the message of the error
  function test(value: unknown, description: null | string) {
    if (description == null) {
      expect(() => checkJsonLike(value, 'caller')).not.toThrow()
    } else {
      expect(() => checkJsonLike(value, 'caller')).toThrow(
        new Error(`[caller] ${description} is not a JSON value`),
      )
    }
  }

  it('base', () => {
    test(null, null)
    test(undefined, null)
    test(false, null)
    test(true, null)
    test(0, null)
    test(-1.5, null)
    test('', null)
    test('text', null)
    test([], null)
    test({}, null)
    test({ __proto__: null }, null)
    // The items of an array or an object stay unchecked
    test([new Date(0), NaN], null)
    test({ value: new Map() }, null)
  })

  it('errors', () => {
    test(NaN, 'NaN')
    test(Infinity, 'Infinity')
    test(-Infinity, '-Infinity')
    test(new Date(0), 'an object of class Date')
    test(new Map(), 'an object of class Map')
    // An own property named constructor leaves the name of the class
    const date = new Date(0)
    date.constructor = Map
    test(date, 'an object of class Date')
    test(
      new (class {
        value = 1
      })(),
      'an object of a class without a name',
    )
    test(
      Object.create({ __proto__: null }),
      'an object of a class without a name',
    )
    test(() => 0, 'a function')
    test(Symbol('value'), 'a symbol')
    test(BigInt(1), 'a bigint')
  })
})
