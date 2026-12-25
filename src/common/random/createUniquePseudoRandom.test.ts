import { describe, it, expect } from 'vitest'
import {
  createUniquePseudoRandom,
  UNIQUE_PSEUDO_RANDOM_MAX_COUNT,
} from './createUniquePseudoRandom'

describe('createUniquePseudoRandom', () => {
  function test(count: number, startFrom: number, expected: number[]) {
    const random = createUniquePseudoRandom(count, startFrom)
    const numbers: number[] = []
    for (let i = 0; i < expected.length; i++) {
      numbers.push(random())
    }
    expect(numbers).toEqual(expected)
  }

  it('base', () => {
    // Each count gives its numbers in one fixed order, which a caller continues by passing its last number as
    // startFrom. The counts up to 4 and the count 6 have no coprime step other than 1 and count - 1.
    // Their numbers therefore come in order
    test(1, 0, [0])
    test(2, 0, [1, 0])
    test(3, 0, [2, 1, 0])
    test(4, 0, [3, 2, 1, 0])
    test(5, 0, [3, 1, 4, 2, 0])
    test(6, 0, [5, 4, 3, 2, 1, 0])
    test(7, 0, [4, 1, 5, 2, 6, 3, 0])
    test(8, 0, [5, 2, 7, 4, 1, 6, 3, 0])
    test(9, 0, [7, 5, 3, 1, 8, 6, 4, 2, 0])
    test(10, 0, [7, 4, 1, 8, 5, 2, 9, 6, 3, 0])
    test(10, 3, [0, 7, 4, 1, 8, 5, 2, 9, 6, 3])
    expect(() =>
      createUniquePseudoRandom(UNIQUE_PSEUDO_RANDOM_MAX_COUNT),
    ).not.toThrow()
    for (let count = 1; count < 500; count++) {
      const random = createUniquePseudoRandom(count)
      const values = new Set<number>()
      for (let i = 0; i < count; i++) {
        values.add(random())
      }
      // The first `count` calls give each number from 0 to count - 1 exactly once
      expect([values.size, Math.min(...values), Math.max(...values)]).toEqual([
        count,
        0,
        count - 1,
      ])
      // The next `count` calls give the same numbers again
      for (let i = 0; i < count; i++) {
        values.add(random())
      }
      expect(values.size).toBe(count)
    }
  })

  it('starts from a random number by default', () => {
    // The test fails by chance if ten functions with the count 1000 all give the same first number. The probability of
    // this is 1e-27
    const firstValues = new Set<number>()
    for (let i = 0; i < 10; i++) {
      firstValues.add(createUniquePseudoRandom(1000)())
    }
    expect(firstValues.size).toBeGreaterThan(1)
  })

  it('scatters the numbers: no count up to 1000 gives a run of more than 6 numbers that only rise or only fall', () => {
    const countsOrdered: number[] = []
    for (let count = 1; count <= 1000; count++) {
      const random = createUniquePseudoRandom(count, 0)
      let previous = random()
      let direction = 0
      let run = 1
      let runLongest = 1
      for (let i = 1; i < count; i++) {
        const value = random()
        const directionNext = value > previous ? 1 : -1
        run = directionNext === direction ? run + 1 : 2
        direction = directionNext
        runLongest = Math.max(runLongest, run)
        previous = value
      }
      // The bound is the run of the count 6, whose 6 numbers all come in order
      if (runLongest > 6) {
        countsOrdered.push(count)
      }
    }
    expect(countsOrdered).toEqual([])
  })

  it('errors', () => {
    expect(() => createUniquePseudoRandom(NaN)).toThrow(
      '[random][createUniquePseudoRandom] count (NaN) must be an integer > 0',
    )
    expect(() => createUniquePseudoRandom(2.5)).toThrow('count (2.5)')
    expect(() => createUniquePseudoRandom(0)).toThrow(
      '[random][createUniquePseudoRandom] count (0) must be an integer > 0',
    )
    expect(() => createUniquePseudoRandom(-1)).toThrow(
      '[random][createUniquePseudoRandom] count (-1) must be an integer > 0',
    )
    expect(() =>
      createUniquePseudoRandom(UNIQUE_PSEUDO_RANDOM_MAX_COUNT + 1),
    ).toThrow(
      `[random][createUniquePseudoRandom] count (${UNIQUE_PSEUDO_RANDOM_MAX_COUNT + 1}) must be <= ${UNIQUE_PSEUDO_RANDOM_MAX_COUNT}`,
    )
    expect(() => createUniquePseudoRandom(3, 3)).toThrow(
      '[random][createUniquePseudoRandom] startFrom (3) must be an integer from 0 to count (3) - 1',
    )
    expect(() => createUniquePseudoRandom(3, 4)).toThrow('startFrom (4)')
    expect(() => createUniquePseudoRandom(3, -1)).toThrow('startFrom (-1)')
    expect(() => createUniquePseudoRandom(3, 0.5)).toThrow('startFrom (0.5)')
    expect(() => createUniquePseudoRandom(3, NaN)).toThrow('startFrom (NaN)')
  })
})
