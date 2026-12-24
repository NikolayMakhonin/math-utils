import { describe, it, expect } from 'vitest'
import { type Priority, priorityCompare, priorityCreate } from './Priority'
import { createTestVariants } from '@flemist/test-variants'

describe('priorityCompare', () => {
  type Args = {
    partsA: number[]
    partsB: number[]
    /** The count of the first parts that both priorities hold as one object */
    sharedPartsCount: number
  }

  const testVariants = createTestVariants(
    ({ partsA, partsB, sharedPartsCount }: Args) => {
      const shared = createPriority(partsA.slice(0, sharedPartsCount), null)
      const a = createPriority(partsA.slice(sharedPartsCount), shared)
      const b = createPriority(partsB.slice(sharedPartsCount), shared)
      expect(priorityCompare(a, b)).toBe(
        Math.sign(partsToNumber(partsA) - partsToNumber(partsB)),
      )
    },
  )

  it('orders every pair of priorities of up to 4 parts, also with common parents', async () => {
    const partsLists = createPartsLists(4)
    const { iterations } = await testVariants({
      partsA: partsLists,
      partsB: partsLists,
      sharedPartsCount: getSharedPartsCounts,
    })()
    // The 121 lists make 121 x 121 = 14641 pairs, and a pair runs once more for
    // every count of first parts that it can share, 6834 more runs in all
    expect(iterations).toBe(21475)
  })

  function createPriority(parts: number[], parent: Priority | null) {
    return parts.reduce(
      (priority, part) => priorityCreate(part, priority),
      parent,
    )
  }

  // The parts as the digits of a decimal number of 4 digits, where a missing
  // digit is 0, such as 1000 - 100 for the parts 1 and -1. A digit outweighs all
  // the digits after it, as a part does in a priority, so the numbers have the
  // order of the priorities
  function partsToNumber(parts: number[]) {
    return parts.reduce((sum, part, i) => sum + part * 10 ** (3 - i), 0)
  }

  // All lists of up to countMax parts from -1, 0, and 1: the empty list, and
  // each part before each list of up to countMax - 1 parts
  function createPartsLists(countMax: number): number[][] {
    if (countMax === 0) {
      return [[]]
    }
    const lists = createPartsLists(countMax - 1)
    return [[], ...[-1, 0, 1].flatMap(part => lists.map(o => [part, ...o]))]
  }

  // Two priorities can hold their first parts as one object only when these
  // parts are equal
  function getSharedPartsCounts({ partsA, partsB }: Args) {
    const counts = [0]
    for (let i = 0; i < partsA.length && partsA[i] === partsB[i]; i++) {
      counts.push(i + 1)
    }
    return counts
  }
})
