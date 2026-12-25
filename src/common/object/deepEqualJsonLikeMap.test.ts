import { describe, it, expect } from 'vitest'
import { deepEqualJsonLikeMap } from './deepEqualJsonLikeMap'

describe('deepEqualJsonLikeMap', () => {
  type MapOrNull = ReadonlyMap<unknown, unknown> | null | undefined

  function test(a: MapOrNull, b: MapOrNull, expected: boolean) {
    expect(deepEqualJsonLikeMap(a, b)).toBe(expected)
    // eslint-disable-next-line sonarjs/arguments-order -- the swapped order checks that the order changes no result
    expect(deepEqualJsonLikeMap(b, a)).toBe(expected)
  }

  it('base', () => {
    test(null, null, true)
    test(undefined, undefined, true)
    test(null, undefined, true)
    test(null, new Map(), false)
    test(undefined, new Map(), false)
    test(new Map(), new Map(), true)
    test(new Map([['x', 1]]), new Map([['x', 1]]), true)
    test(new Map([['x', 1]]), new Map([['x', 2]]), false)
    test(new Map([['x', 1]]), new Map([['y', 1]]), false)
    test(new Map([['x', 1]]), new Map(), false)
    test(
      new Map([
        ['x', 1],
        ['y', 2],
      ]),
      new Map([
        ['y', 2],
        ['x', 1],
      ]),
      true,
    )
    test(new Map([['x', { a: [1] }]]), new Map([['x', { a: [1] }]]), true)
    test(new Map([['x', { a: [1] }]]), new Map([['x', { a: [2] }]]), false)
  })

  it('a key with the value null or undefined counts as an absent one', () => {
    test(new Map([['x', null]]), new Map(), true)
    test(new Map([['x', undefined]]), new Map(), true)
    test(new Map([['x', null]]), new Map([['x', undefined]]), true)
    test(new Map([['x', null]]), new Map([['y', null]]), true)
    test(new Map([['x', null]]), new Map([['y', 5]]), false)
    test(new Map([['x', null]]), new Map([['x', 5]]), false)
    test(
      new Map([
        ['x', 1],
        ['y', null],
      ]),
      new Map([['x', 1]]),
      true,
    )
    test(
      new Map([
        ['x', 1],
        ['y', null],
      ]),
      new Map([
        ['x', 1],
        ['z', 2],
      ]),
      false,
    )
    test(
      new Map([
        ['x', 1],
        ['y', null],
      ]),
      new Map([
        ['x', 1],
        ['z', null],
      ]),
      true,
    )
  })

  it('compares keys as Map does', () => {
    const key = {}
    test(new Map([[key, 1]]), new Map([[key, 1]]), true)
    test(new Map([[{}, 1]]), new Map([[{}, 1]]), false)
    test(new Map([[NaN, 1]]), new Map([[NaN, 1]]), true)
    test(new Map([[0, 1]]), new Map([[-0, 1]]), true)
    test(new Map<unknown, unknown>([[0, 1]]), new Map([['0', 1]]), false)
  })

  it('a map with a value outside JSON is equal to itself', () => {
    const map = new Map([['x', NaN]])
    test(map, map, true)
  })

  it('a value outside JSON after the first difference gives no error', () => {
    test(
      new Map<string, unknown>([
        ['x', 1],
        ['y', new Date(1)],
      ]),
      new Map<string, unknown>([
        ['x', 2],
        ['y', new Date(1)],
      ]),
      false,
    )
  })

  it('errors', () => {
    function testError(
      a: Map<string, unknown>,
      b: Map<string, unknown>,
      description: string,
    ) {
      const error = new Error(
        `[deepEqualJsonLike] ${description} is not a JSON value`,
      )
      expect(() => deepEqualJsonLikeMap(a, b)).toThrow(error)
      // eslint-disable-next-line sonarjs/arguments-order -- the swapped order checks that the order changes no result
      expect(() => deepEqualJsonLikeMap(b, a)).toThrow(error)
    }

    const mapWithDate = new Map([['x', new Date(1)]])
    testError(
      mapWithDate,
      new Map([['x', new Date(1)]]),
      'an object of class Date',
    )
    testError(mapWithDate, new Map([['x', 1]]), 'an object of class Date')
    // The other map lacks the key of the date
    testError(mapWithDate, new Map(), 'an object of class Date')
    testError(mapWithDate, new Map([['y', null]]), 'an object of class Date')
  })
})
