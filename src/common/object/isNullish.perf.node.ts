import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { isNotNullish, isNullish } from './isNullish'

describe('isNullish perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  // Each function has a helper of its own. In a common helper, V8 would see several functions at the same call, so it
  // could not inline them. In real code, it can, because a call there calls one function
  function createRepeatedIsNullish(value: unknown) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = isNullish
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        if (target(value)) {
          count++
        }
      }
      return count
    }
  }

  function createRepeatedIsNotNullish(value: unknown) {
    const target = isNotNullish
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        if (target(value)) {
          count++
        }
      }
      return count
    }
  }

  it('isNullish and isNotNullish on nullish values and an object', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedIsNullish(null),
        createRepeatedIsNullish(undefined),
        createRepeatedIsNullish({}),
        createRepeatedIsNotNullish(null),
        createRepeatedIsNotNullish({}),
      ],
    })
    console.log(
      '[test][isNullish] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [189 +/- 0, 216 +/- 0, 162 +/- 0, 162 +/- 0, 189 +/- 0]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0]
  })
})
