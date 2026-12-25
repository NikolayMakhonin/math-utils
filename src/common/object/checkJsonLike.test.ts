import { describe, expect, it } from 'vitest'
import { checkJsonLike } from './checkJsonLike'

describe('checkJsonLike', () => {
  // The argument description is null if the value should pass. If it should throw, it is the text by which the message
  // of the error describes the value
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
    // The message names the class also if the object has a property of its own with the name constructor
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
