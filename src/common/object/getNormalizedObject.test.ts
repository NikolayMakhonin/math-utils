import { describe, it, expect } from 'vitest'
import { arrayShuffle, Random } from 'src/common/random'
import {
  getNormalizedObject,
  type GetNormalizedObjectOptions,
} from './getNormalizedObject'

describe('getNormalizedObject', () => {
  function test(
    value: unknown,
    expectedJson: string | undefined,
    options?: null | GetNormalizedObjectOptions,
  ) {
    expect(JSON.stringify(getNormalizedObject(value, options))).toBe(
      expectedJson,
    )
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
    test({ b: 2, a: 1 }, '{"b":2,"a":1}')
    // Every object lists its integer keys first, in numeric order
    test({ b: 1, 10: 2, 9: 3 }, '{"9":3,"10":2,"b":1}')
    test(
      { a: null, b: undefined, c: 0, d: '', e: false },
      '{"c":0,"d":"","e":false}',
    )
    test(
      { b: { d: 4, c: null }, a: [{ f: 6, e: 5 }, null] },
      '{"b":{"d":4},"a":[{"f":6,"e":5},null]}',
    )
  })

  it('sorts keys only with sortKeys, then also in the objects inside of objects and arrays', () => {
    const value = { b: { d: 4, c: 3 }, a: [{ f: 6, e: 5 }, [{ h: 8, g: 7 }]] }
    const valueJson = JSON.stringify(value)
    test(value, valueJson, null)
    test(value, valueJson, {})
    test(value, valueJson, { sortKeys: null })
    test(value, valueJson, { sortKeys: false })
    test(value, '{"a":[{"e":5,"f":6},[{"g":7,"h":8}]],"b":{"c":3,"d":4}}', {
      sortKeys: true,
    })
  })

  it('sortKeys sorts from 0 to 20 keys by their code units, whatever their order in the source', () => {
    const rnd = new Random(0)
    // A sort by localeCompare would put `a` before `B`, and `é` before `z`
    const allKeys = 'A B C D a b c d e f g h i j k l m n z é'.split(' ')
    for (let count = 0; count <= allKeys.length; count++) {
      const keys = allKeys.slice(0, count)
      const expectedJson = JSON.stringify(createObject(keys))
      for (let i = 0; i < 100; i++) {
        test(createObject(arrayShuffle(rnd, [...keys])), expectedJson, {
          sortKeys: true,
        })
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

  it('copies the keys constructor and __proto__ like other keys, and takes an object without a prototype', () => {
    const result = getNormalizedObject(
      JSON.parse(
        '{"constructor": 2, "__proto__": {"b": 1, "a": null}}',
      ) as Record<string, unknown>,
    )
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype)
    expect(result.b).toBeUndefined()
    expect(JSON.stringify(result)).toBe('{"constructor":2,"__proto__":{"b":1}}')

    test({ __proto__: null, b: 1, a: 2 }, '{"b":1,"a":2}')
  })
})
