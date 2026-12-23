import { describe, it, expect } from 'vitest'
import { isPlainObject } from './isPlainObject'

describe('isPlainObject', () => {
  function test(value: unknown, expected: boolean) {
    expect(isPlainObject(value)).toBe(expected)
  }

  it('base', () => {
    test({}, true)
    test(Object.create(null), true)
    // Own keys __proto__ and constructor, which a check that reads these properties would misread
    test(JSON.parse('{"__proto__": {"a": 1}}'), true)
    test({ constructor: Array }, true)

    test(null, false)
    test(undefined, false)
    test(0, false)
    test('', false)
    test(true, false)
    test(0n, false)
    test(Symbol('a'), false)
    test(() => {}, false)
    // A function whose prototype is Object.prototype, which a check of the prototype alone would accept
    test(Function.prototype, false)

    test([], false)
    test(new Date(), false)
    test(new Item(), false)
    // Prototype chains that reach Object.prototype or null through another object, which a check that walks the chain
    // would accept
    test(Object.create({}), false)
    test(Object.create({ __proto__: null }), false)
  })

  // A class whose instance Object.prototype.toString reports as [object Object], as it reports a plain object
  class Item {
    value = 1
  }
})
