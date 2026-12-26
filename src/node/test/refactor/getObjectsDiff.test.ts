import { describe, it, expect } from 'vitest'
import { DIFF_NEW, DIFF_OLD, getObjectsDiff } from './getObjectsDiff'

function diff(valueOld: unknown, valueNew: unknown) {
  return { [DIFF_OLD]: valueOld, [DIFF_NEW]: valueNew }
}

/** A handleDiff whose results show what it got */
function wrapDiff(valueOld: unknown, valueNew: unknown, wrapped: unknown) {
  return { valueOld, valueNew, wrapped }
}

describe('getObjectsDiff', () => {
  function test(valueOld: unknown, valueNew: unknown, expected: unknown) {
    expect(getObjectsDiff(valueOld, valueNew)).toEqual(expected)
  }

  it('base', () => {
    test(null, null, null)
    test(1, 1, null)
    test(1, 2, diff(1, 2))
    test([], [], null)
    test({}, {}, null)
    test([1], [1], null)
    test({ a: 1 }, { a: 1 }, null)
    test([1], [2], [diff(1, 2)])
    test({ a: 1 }, { a: 2 }, { a: diff(1, 2) })
    test({ a: [{ b: 1 }] }, { a: [{ b: 2 }] }, { a: [{ b: diff(1, 2) }] })
    test([], {}, diff([], {}))
  })

  it('arrays of different lengths', () => {
    test([1, 2, 3], [1, 2], [diff(3, undefined)])
    test([1, 2], [1, 2, 3], [diff(undefined, 3)])
    test([1], [], [diff(1, undefined)])
    test([], [1], [diff(undefined, 1)])
    test([1, 2], [3], [diff(1, 3), diff(2, undefined)])
  })

  it('objects with different keys', () => {
    test({ a: 1 }, {}, { a: diff(1, undefined) })
    test({}, { a: 1 }, { a: diff(undefined, 1) })
    test({ a: 1 }, { b: 2 }, { a: diff(1, undefined), b: diff(undefined, 2) })
  })

  it('values of different kinds', () => {
    test({}, [], diff({}, []))
    test({ a: 1 }, [1], diff({ a: 1 }, [1]))
    test([1], { a: 1 }, diff([1], { a: 1 }))
    test({}, 1, diff({}, 1))
    test({}, null, diff({}, null))
  })

  it('class instances are compared by identity', () => {
    const date = new Date(1)
    test(date, date, null)
    test(new Date(1), new Date(1), diff(new Date(1), new Date(1)))
    test(new Date(1), new Date(2), diff(new Date(1), new Date(2)))
    test({}, new Date(1), diff({}, new Date(1)))
  })

  it('objects without prototype', () => {
    function create(value: number) {
      return { __proto__: null, a: value }
    }
    test(create(1), create(1), null)
    test(create(1), create(2), { a: diff(1, 2) })
    test({ a: 1 }, create(1), null)
  })

  it('handleDiff', () => {
    expect(getObjectsDiff([1, 2], [1], wrapDiff)).toEqual(
      wrapDiff([1, 2], [1], [wrapDiff(2, undefined, diff(2, undefined))]),
    )
  })

  it('handleDiff of objects', () => {
    expect(getObjectsDiff({ a: 1, b: 1 }, { a: 2, b: 1 }, wrapDiff)).toEqual(
      wrapDiff(
        { a: 1, b: 1 },
        { a: 2, b: 1 },
        { a: wrapDiff(1, 2, diff(1, 2)) },
      ),
    )
  })

  it('handleDiff returning null drops the difference', () => {
    function dropOne(valueOld: unknown, _: unknown, handled: unknown) {
      return valueOld === 1 ? null : handled
    }
    expect(getObjectsDiff({ a: 1 }, { a: 2 }, () => null)).toBeNull()
    expect(getObjectsDiff([1], [2], () => null)).toBeNull()
    // With no difference left inside, the two objects count as equal
    expect(getObjectsDiff({ a: 1, b: 1 }, { a: 2, b: 2 }, dropOne)).toBeNull()
    expect(getObjectsDiff({ a: 1, b: 3 }, { a: 2, b: 4 }, dropOne)).toEqual({
      b: diff(3, 4),
    })
  })

  it('__proto__ key stays a key in the diff, not the prototype', () => {
    function testProto(valueOld: string, valueNew: string, expected: string) {
      const result: unknown = getObjectsDiff(
        JSON.parse(valueOld),
        JSON.parse(valueNew),
      )
      // The text holds only own keys, so it would be {} if the difference had become the prototype
      expect(JSON.stringify(result)).toBe(expected)
    }

    testProto(
      '{"__proto__": 1}',
      '{"__proto__": 2}',
      '{"__proto__":{"-":1,"+":2}}',
    )
    testProto('{"__proto__": 1}', '{}', '{"__proto__":{"-":1}}')
    testProto('{}', '{"__proto__": 1}', '{"__proto__":{"+":1}}')
  })

  it('inherited properties count as absent keys', () => {
    test({ toString: 1 }, {}, { toString: diff(1, undefined) })
    test({}, { toString: 1 }, { toString: diff(undefined, 1) })
    test(
      JSON.parse('{"constructor": 1}'),
      {},
      JSON.parse('{"constructor": {"-": 1}}'),
    )
  })
})
