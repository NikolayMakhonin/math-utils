import { describe, it, expect } from 'vitest'
import { deepCloneJsonLike } from './deepCloneJsonLike'

describe('deepCloneJsonLike', () => {
  function test(value: unknown, expectedJson: string) {
    const clone = deepCloneJsonLike(value)
    expect(JSON.stringify(clone)).toBe(expectedJson)
    checkNoSharedObjects(value, clone)
  }

  function checkNoSharedObjects(value: unknown, clone: unknown) {
    if (value == null || typeof value !== 'object') {
      return
    }
    expect(clone).not.toBe(value)
    for (const [key, item] of Object.entries(value)) {
      checkNoSharedObjects(item, (clone as Record<string, unknown>)[key])
    }
  }

  it('base', () => {
    expect(deepCloneJsonLike(null)).toBeNull()
    expect(deepCloneJsonLike<unknown>(undefined)).toBeNull()
    test(0, '0')
    test('', '""')
    test('a', '"a"')
    test(true, 'true')

    test([], '[]')
    test([1, null, undefined], '[1,null,null]')
    test([[1], [[2]]], '[[1],[[2]]]')

    test({}, '{}')
    test({ a: 1, b: null, c: undefined }, '{"a":1,"b":null,"c":null}')
    test({ b: { c: [{ d: 1 }] }, a: [] }, '{"b":{"c":[{"d":1}]},"a":[]}')
  })

  it('gives null for an undefined item and for a hole of an array', () => {
    const source: unknown[] = [undefined]
    source[2] = 1
    // The function `test` above could not check this, because a JSON text shows null for undefined and for a hole too
    expect(deepCloneJsonLike(source)).toStrictEqual([null, null, 1])
  })

  it('leaves the source unchanged', () => {
    const source = { a: [undefined, { b: undefined }], c: undefined }
    deepCloneJsonLike(source)
    expect(source).toStrictEqual({
      a: [undefined, { b: undefined }],
      c: undefined,
    })
  })

  it('copies no property that an object inherits from Object.prototype', () => {
    const objectPrototype = Object.prototype as { inherited?: unknown }
    objectPrototype.inherited = 1
    try {
      test({ a: 1 }, '{"a":1}')
    } finally {
      delete objectPrototype.inherited
    }
  })

  it('errors', () => {
    expect(() => deepCloneJsonLike(new Date(1))).toThrow(
      '[deepCloneJsonLike] an object of class Date is not a JSON value',
    )
    expect(() => deepCloneJsonLike({ date: new Date(1) })).toThrow(
      'an object of class Date',
    )
    expect(() => deepCloneJsonLike([new Map()])).toThrow(
      'an object of class Map',
    )
    expect(() => deepCloneJsonLike({ a: NaN })).toThrow(
      'NaN is not a JSON value',
    )
    expect(() => deepCloneJsonLike([() => {}])).toThrow(
      'a function is not a JSON value',
    )
  })

  it('copies the keys constructor and __proto__ like other keys, and takes an object without a prototype', () => {
    test(JSON.parse('{"constructor": {"a": 1}}'), '{"constructor":{"a":1}}')

    const source = JSON.parse('{"__proto__": {"isAdmin": true}}') as Record<
      string,
      unknown
    >
    const clone = deepCloneJsonLike(source)
    expect(Object.getPrototypeOf(clone)).toBe(Object.prototype)
    expect(clone.isAdmin).toBeUndefined()
    expect(JSON.stringify(clone)).toBe('{"__proto__":{"isAdmin":true}}')
    checkNoSharedObjects(source, clone)

    test({ __proto__: null, a: 1 }, '{"a":1}')
  })
})
