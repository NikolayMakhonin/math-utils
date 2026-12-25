import { describe, it, expect, expectTypeOf } from 'vitest'
import { Random } from './Random'
import {
  arrayShuffle,
  randomBoolean,
  randomEnum,
  randomFloat,
  randomIndexWeighted,
  randomInt,
  randomItem,
  randomItems,
} from './helpers'

/**
 * Random whose next() always returns value,
 * so that tests can check results that a real generator returns rarely
 */
class RandomFixed extends Random {
  readonly #value: number

  constructor(value: number) {
    super()
    this.#value = value
  }

  override next(): number {
    return this.#value
  }
}

// The largest value of Random.next() with a seed
const RANDOM_MAX = 1 - 2 ** -32

describe('randomFloat', () => {
  function test(
    value: number,
    from: number,
    toExclusive: number | null,
    expected: number,
  ) {
    expect(randomFloat(new RandomFixed(value), from, toExclusive)).toBe(
      expected,
    )
  }

  it('base', () => {
    test(0, 5, null, 0)
    test(0.5, 4, null, 2)
    test(0, 1, 3, 1)
    test(0.5, 1, 3, 2)
    test(0.5, -3, -1, -2)
  })

  it('never reaches toExclusive', () => {
    test(RANDOM_MAX, 2 ** 40, 2 ** 40 + 1, 2 ** 40)
    test(RANDOM_MAX, 2 ** 53, 2 ** 53 + 2, 2 ** 53)
    expect(randomFloat(new RandomFixed(RANDOM_MAX), 0, 1)).toBeLessThan(1)
    expect(randomFloat(new RandomFixed(RANDOM_MAX), 1, 2)).toBeLessThan(2)
  })

  it('errors', () => {
    const rnd = new Random(0)
    for (const toExclusive of [0, -1, NaN, Infinity]) {
      expect(() => randomFloat(rnd, toExclusive)).toThrow(
        new Error(
          `[random][randomFloat] toExclusive (${toExclusive}) - from (0) must be a finite number > 0`,
        ),
      )
    }
    for (const [from, toExclusive] of [
      [2, 1],
      [1, 1],
      [0, NaN],
      [NaN, 1],
      [-1e308, 1e308],
    ]) {
      expect(() => randomFloat(rnd, from, toExclusive)).toThrow(
        new Error(
          `[random][randomFloat] toExclusive (${toExclusive}) - from (${from}) must be a finite number > 0`,
        ),
      )
    }
  })
})

describe('randomInt', () => {
  it('base', () => {
    const rnd = new RandomFixed(0.5)
    expect(randomInt(rnd, 3)).toBe(1)
    expect(randomInt(rnd, 3, null)).toBe(1)
    expect(randomInt(rnd, 10, 13)).toBe(11)
    expect(randomInt(rnd, -3, 0)).toBe(-2)
    expect(randomInt(new RandomFixed(0), -3, 0)).toBe(-3)
  })

  it('stays below toExclusive also for the largest number that Random gives', () => {
    const rnd = new RandomFixed(RANDOM_MAX)
    expect(randomInt(rnd, 3)).toBe(2)
    expect(randomInt(rnd, 2 ** 40, 2 ** 40 + 1)).toBe(2 ** 40)
  })

  it('errors', () => {
    const rnd = new Random(0)
    for (const [from, toExclusive] of [
      [0.5, 3],
      [0, 2.5],
      [2.5, null],
      [NaN, null],
    ] as const) {
      expect(() => randomInt(rnd, from, toExclusive)).toThrow(
        new Error(
          `[random][randomInt] from (${from}) and toExclusive (${toExclusive}) must be integers`,
        ),
      )
    }
    expect(() => randomInt(rnd, 3, 3)).toThrow(
      new Error(
        '[random][randomFloat] toExclusive (3) - from (3) must be a finite number > 0',
      ),
    )
  })
})

describe('randomIndexWeighted', () => {
  function test(weights: number[], expected: number) {
    expect(randomIndexWeighted(new Random(0), weights)).toBe(expected)
    expect(
      randomIndexWeighted(new Random(0), weights.length, o => weights[o]),
    ).toBe(expected)
  }

  it('base', () => {
    test([], -1)
    test([0], -1)
    test([0, 0], -1)
    test([1], 0)
    test([1, 0], 0)
    test([0, 1], 1)
    test([0, 1, 0], 1)
  })

  it('selects each index as often as its weight says', () => {
    const indexes = Array.from({ length: 8 }, (_, i) =>
      randomIndexWeighted(new RandomFixed(i / 8), [1, 0, 3, 4]),
    )
    expect(indexes).toEqual([0, 2, 2, 2, 3, 3, 3, 3])
    expect(randomIndexWeighted(new RandomFixed(RANDOM_MAX), [1, 3])).toBe(1)
  })

  it('never gives an index with the weight 0', () => {
    // The largest value of Math.random(), which comes nearest to the sum of the weights
    const rnd = new RandomFixed(1 - 2 ** -53)
    expect(randomIndexWeighted(rnd, [0.1, 0.2, 0.3, 0])).toBe(2)
    expect(randomIndexWeighted(rnd, [0.1, 0.2, 0.3, 0, 0])).toBe(2)
    expect(randomIndexWeighted(rnd, [0, 0.1, 0.2, 0.3, 0])).toBe(3)
  })

  it('errors', () => {
    const rnd = new Random(0)
    for (const weight of [-1, -Infinity, NaN, Infinity]) {
      expect(() => randomIndexWeighted(rnd, [2, weight])).toThrow(
        new Error(
          `[random][randomIndexWeighted] weight (${weight}) of index 1 must be a finite number >= 0`,
        ),
      )
    }
    for (const length of [NaN, 1.5, -1]) {
      expect(() => randomIndexWeighted(rnd, length, () => 1)).toThrow(
        new Error(
          `[random][randomIndexWeighted] length (${length}) must be an integer >= 0`,
        ),
      )
    }
    // Code without types can leave getWeight out
    const getWeightMissing = undefined as unknown as () => number
    expect(() => randomIndexWeighted(rnd, 1, getWeightMissing)).toThrow(
      new Error(
        '[random][randomIndexWeighted] weight (undefined) of index 0 must be a finite number >= 0',
      ),
    )
    let callsCount = 0
    expect(() =>
      randomIndexWeighted(rnd, 2, () => {
        callsCount++
        return callsCount <= 2 ? 1 : 0
      }),
    ).toThrow(
      new Error(
        '[random][randomIndexWeighted] getWeight must give the same weight for an index at every call',
      ),
    )
  })
})

describe('randomBoolean', () => {
  function test(
    value: number,
    trueProbability: number | null,
    expected: boolean,
  ) {
    expect(randomBoolean(new RandomFixed(value), trueProbability)).toBe(
      expected,
    )
  }

  it('base', () => {
    test(0, null, true)
    test(0.49, null, true)
    test(0.5, null, false)
    test(RANDOM_MAX, null, false)
  })

  it('trueProbability', () => {
    test(0, 0, false)
    test(RANDOM_MAX, 1, true)
    test(0.2, 0.3, true)
    test(0.3, 0.3, false)
  })

  it('errors', () => {
    const rnd = new Random(0)
    for (const trueProbability of [NaN, -0.1, 1.1]) {
      expect(() => randomBoolean(rnd, trueProbability)).toThrow(
        new Error(
          `[random][randomBoolean] trueProbability (${trueProbability}) must be from 0 to 1`,
        ),
      )
    }
  })
})

describe('arrayShuffle', () => {
  it('base', () => {
    const rnd = new Random(0)
    expect(arrayShuffle(rnd, [])).toEqual([])
    expect(arrayShuffle(rnd, [1])).toEqual([1])
  })

  it('shuffles in place and keeps all items', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8]
    const result = arrayShuffle(new Random(0), items)
    expect(result).toBe(items)
    expect(items).not.toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(items).toHaveLength(8)
    expect(new Set(items)).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8]))
  })

  it('selects all permutations with equal probability', () => {
    const rnd = new Random(0)
    const iterations = 60000
    const counts = new Map<string, number>()
    for (let i = 0; i < iterations; i++) {
      const key = arrayShuffle(rnd, [1, 2, 3]).join('')
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    expect(counts.size).toBe(6)
    counts.forEach(count => {
      expect(Math.abs(count / (iterations / 6) - 1)).toBeLessThan(0.05)
    })
  })
})

describe('randomItem', () => {
  it('base', () => {
    const items = ['a', 'b', 'c']
    const itemsPicked = Array.from({ length: 3 }, (_, i) =>
      randomItem(new RandomFixed(i / 3), items),
    )
    expect(itemsPicked).toEqual(['a', 'b', 'c'])
    expect(items).toEqual(['a', 'b', 'c'])
    expect(randomItem(new RandomFixed(0.5), 'abc')).toBe('b')
  })

  it('remove takes the item out of items and puts the last item into its place', () => {
    const items = ['a', 'b', 'c', 'd']
    expect(randomItem(new RandomFixed(0.25), items, true)).toBe('b')
    expect(items).toEqual(['a', 'd', 'c'])
    expect(randomItem(new RandomFixed(RANDOM_MAX), items, true)).toBe('c')
    expect(items).toEqual(['a', 'd'])
  })

  it('errors', () => {
    expect(() => randomItem(new Random(0), [])).toThrow(
      new Error('[random][randomItem] items is empty'),
    )
  })
})

describe('randomItems', () => {
  it('base', () => {
    const rnd = new Random(0)
    expect(randomItems(rnd, [], 0)).toEqual([])
    expect(randomItems(rnd, [1], 0)).toEqual([])
    expect(randomItems(rnd, [1], 2)).toEqual([1, 1])
  })

  it('remove takes the selected items out of items', () => {
    const rnd = new Random(0)
    const items = [1, 2, 3]
    const result = randomItems(rnd, items, 2, true)
    expect(result).toHaveLength(2)
    expect(items).toHaveLength(1)
    expect(new Set([...result, ...items])).toEqual(new Set([1, 2, 3]))
  })

  it('errors', () => {
    const rnd = new Random(0)
    const errorEmpty = new Error('[random][randomItem] items is empty')
    expect(() => randomItems(rnd, [], 1)).toThrow(errorEmpty)
    expect(() => randomItems(rnd, [1], 2, true)).toThrow(errorEmpty)
    for (const count of [NaN, -1, 1.5]) {
      expect(() => randomItems(rnd, [1], count)).toThrow(
        new Error(
          `[random][randomItems] count (${count}) must be an integer >= 0`,
        ),
      )
    }
  })
})

describe('randomEnum', () => {
  // The object that TypeScript emits for an enum, where a numeric member also maps its value back to its name. The test
  // writes it out, because erasableSyntaxOnly of tsconfig.new.json rejects the syntax of enum
  const NumericEnum = { A: 0, '0': 'A', B: 1, '1': 'B', C: 2, '2': 'C' }

  function testValues(
    expected: unknown[],
    predicate?: null | ((value: unknown) => boolean),
  ) {
    const values = expected.map((_, i) =>
      randomEnum(new RandomFixed(i / expected.length), NumericEnum, predicate),
    )
    expect(values).toEqual(expected)
  }

  it('gives each value of a numeric enum, and none of its names', () => {
    testValues([0, 1, 2])
  })

  it('gives only the values for which predicate returns true', () => {
    testValues([1, 2], value => value !== NumericEnum.A)
  })

  it('takes an object whose type is an interface, and gives the type of its values', () => {
    interface Levels {
      low: 1
      high: 2
    }
    const levels: Levels = { low: 1, high: 2 }
    const value = randomEnum(new RandomFixed(0), levels)
    expectTypeOf(value).toEqualTypeOf<1 | 2>()
    expect(value).toBe(1)
  })

  it('errors', () => {
    const rnd = new Random(0)
    const errorEmpty = new Error('[random][randomItem] items is empty')
    expect(() => randomEnum(rnd, {})).toThrow(errorEmpty)
    expect(() => randomEnum(rnd, NumericEnum, () => false)).toThrow(errorEmpty)
  })
})
