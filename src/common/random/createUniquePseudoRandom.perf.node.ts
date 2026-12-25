import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import {
  createUniquePseudoRandom,
  UNIQUE_PSEUDO_RANDOM_MAX_COUNT,
} from './createUniquePseudoRandom'

describe('createUniquePseudoRandom perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  // Each creation gets another one of the 16 largest counts, for which the function greatestCommonDivisor takes the
  // most rounds
  const COUNTS_COUNT = 16
  const COUNTS = Array.from(
    { length: COUNTS_COUNT },
    (_, i) => UNIQUE_PSEUDO_RANDOM_MAX_COUNT - i,
  )
  // The worst count that was found. The search for its step takes 330 rounds of greatestCommonDivisor. The multiples of
  // 15 and the largest million counts were tried
  const COUNT_SEARCH_LONGEST = 856419795

  it('the returned function and the creation of a function', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const create = createUniquePseudoRandom
    const random = createUniquePseudoRandom(UNIQUE_PSEUDO_RANDOM_MAX_COUNT, 0)
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        // Calls of a function with the largest count, which callers use to get unique numbers
        () => {
          let hash = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            hash ^= random()
          }
          return hash
        },
        () => {
          let hash = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            hash ^= create(COUNTS[i % COUNTS_COUNT], i)()
          }
          return hash
        },
        () => {
          let hash = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            hash ^= create(COUNT_SEARCH_LONGEST, i)()
          }
          return hash
        },
        // Creations with the default count and a random start, which callers use to get unique numbers
        () => {
          let hash = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            hash ^= create()()
          }
          return hash
        },
      ],
    })
    console.log(
      '[test][createUniquePseudoRandom] measured the returned function and the creation' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [693 +/- 140, 36753 +/- 6111, 276513 +/- 19683, 31617 +/- 5566]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 15200 +/- 0, 15200 +/- 0, 16800 +/- 0]
  })
})
