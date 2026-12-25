import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import * as helpers from './helpers'
import { Random } from './Random'

describe('random helpers perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  const ITEMS_COUNT = 16

  it('every function on its usual input', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const {
      arrayShuffle,
      randomBoolean,
      randomEnum,
      randomFloat,
      randomIndexWeighted,
      randomInt,
      randomItem,
      randomItems,
    } = helpers
    const items = Array.from({ length: ITEMS_COUNT }, (_, i) => i)
    const weights = [0, 0.5, 1, 1.5, 2, 0, 0.5, 1]
    const levels = { l1: 1, l2: 2, l3: 3, l4: 4, l5: 5, l6: 6, l7: 7, l8: 8 }

    // Each measured function starts with a new generator of the same seed, because calcPerformance refuses a function
    // that allocates differently from call to call
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          const rnd = new Random(1)
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += randomFloat(rnd, i, 1000)
          }
          return sum
        },
        () => {
          const rnd = new Random(1)
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += randomInt(rnd, i, 1000)
          }
          return sum
        },
        () => {
          const rnd = new Random(1)
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += randomBoolean(rnd) ? 1 : 0
          }
          return sum
        },
        () => {
          const rnd = new Random(1)
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += randomIndexWeighted(rnd, weights)
          }
          return sum
        },
        () => {
          const rnd = new Random(1)
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += randomIndexWeighted(rnd, weights.length, o => weights[o])
          }
          return sum
        },
        () => {
          const rnd = new Random(1)
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += randomItem(rnd, items)
          }
          return sum
        },
        () => {
          const rnd = new Random(1)
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += randomItems(rnd, items, 4).length
          }
          return sum
        },
        () => {
          const rnd = new Random(1)
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += randomEnum(rnd, levels)
          }
          return sum
        },
        () => {
          const rnd = new Random(1)
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += arrayShuffle(rnd, items).length
          }
          return sum
        },
      ],
    })
    console.log(
      '[test][random helpers] measured randomFloat, randomInt, randomBoolean, randomIndexWeighted with a list and with' +
        ' a function, randomItem, randomItems, randomEnum, and arrayShuffle' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [1702 +/- 1, 1765 +/- 39, 1702 +/- 0, 6256 +/- 39, 11710 +/- 369, 1954 +/- 39,
    // 11628 +/- 430, 29717 +/- 813, 27262 +/- 39]
    // gc.allocatedBytes.absoluteDiff: [56 +/- 0, 40 +/- 0, 40 +/- 0, 40 +/- 0, 40 +/- 0, 40 +/- 0, 18440 +/- 0,
    // 29640 +/- 0, 40 +/- 0]
    // In each of these functions, 40 bytes are those of the generator that it creates
  })
})
