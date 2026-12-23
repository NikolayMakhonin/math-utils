import { describe, it, expect } from 'vitest'
import { arrayShuffle, Random } from 'src/common/random'
import { getNormalizedObject } from './getNormalizedObject'

describe('getNormalizedObject', () => {
  function test(value: unknown, expectedJson: string | undefined) {
    expect(JSON.stringify(getNormalizedObject(value))).toBe(expectedJson)
  }

  function createObject(keys: string[]) {
    return Object.fromEntries(keys.map(o => [o, o]))
  }

  it('base', () => {
    test(null, 'null')
    test(undefined, undefined)
    test(0, '0')
    test('', '""')
    test('a', '"a"')
    test(false, 'false')

    test([], '[]')
    test([null, 1, undefined], '[null,1,null]')

    test({}, '{}')
    test({ b: 2, a: 1 }, '{"a":1,"b":2}')
    // Every object lists its integer keys first, in numeric order
    test({ b: 1, 10: 2, 9: 3 }, '{"9":3,"10":2,"b":1}')
    test(
      { a: null, b: undefined, c: 0, d: '', e: false },
      '{"c":0,"d":"","e":false}',
    )
    test(
      { b: { d: 4, c: null }, a: [{ f: 6, e: 5 }, null] },
      '{"a":[{"e":5,"f":6},null],"b":{"d":4}}',
    )
  })

  it('sorts from 0 to 20 keys by their code units, whatever their order in the source', () => {
    const rnd = new Random(0)
    // With localeCompare, a would come before B, and é before z
    const allKeys = 'A B C D a b c d e f g h i j k l m n z é'.split(' ')
    for (let count = 0; count <= allKeys.length; count++) {
      const keys = allKeys.slice(0, count)
      const expectedJson = JSON.stringify(createObject(keys))
      for (let i = 0; i < 100; i++) {
        test(createObject(arrayShuffle(rnd, [...keys])), expectedJson)
      }
    }
  })

  it('leaves the source unchanged and shares no array or object with it', () => {
    const child = { b: 1, a: null }
    const childs = [child]
    const source = { childs, c: null }

    const result = getNormalizedObject(source)

    expect(result).not.toBe(source)
    expect(result.childs).not.toBe(childs)
    expect(result.childs[0]).not.toBe(child)
    expect(JSON.stringify(source)).toBe(
      '{"childs":[{"b":1,"a":null}],"c":null}',
    )
  })

  it('errors', () => {
    expect(() => getNormalizedObject(new Date(1))).toThrow(
      '[getNormalizedObject] an object of class Date is not a JSON value',
    )
    expect(() => getNormalizedObject({ date: new Date(1) })).toThrow(
      'an object of class Date',
    )
    expect(() => getNormalizedObject([new Date(1)])).toThrow(
      'an object of class Date',
    )

    class Item {
      b = 2
      a = 1
    }
    expect(() => getNormalizedObject(new Item())).toThrow(
      'an object of class Item',
    )
    expect(() => getNormalizedObject({ a: NaN })).toThrow(
      'NaN is not a JSON value',
    )
    expect(() => getNormalizedObject({ a: () => {} })).toThrow(
      'a function is not a JSON value',
    )
  })

  it('special keys', () => {
    const result = getNormalizedObject(
      JSON.parse(
        '{"constructor": 2, "__proto__": {"b": 1, "a": null}}',
      ) as Record<string, unknown>,
    )
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype)
    expect(result.b).toBeUndefined()
    expect(JSON.stringify(result)).toBe('{"__proto__":{"b":1},"constructor":2}')

    test(Object.assign(Object.create(null), { b: 1, a: 2 }), '{"a":2,"b":1}')
  })
})
