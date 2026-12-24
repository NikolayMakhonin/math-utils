import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { isPlainObject } from './isPlainObject'

describe('isPlainObject perf', () => {
  // A call lasts a few steps of the counter, so each measured function makes many calls
  const CALLS_COUNT = 100

  function createRepeatedCall(value: unknown) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = isPlainObject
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

  it('isPlainObject on null, a number, a string, an object and an array of JSON, an object without a prototype, and a class instance', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(null),
        createRepeatedCall(1),
        createRepeatedCall('value'),
        // An object and an array as the JSON helpers of the library get them
        createRepeatedCall(JSON.parse('{"a": 1}')),
        createRepeatedCall(JSON.parse('[1]')),
        createRepeatedCall({ __proto__: null }),
        createRepeatedCall(new Item()),
      ],
    })
    console.log(
      '[test][isPlainObject] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // Best cycles.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [405 +/- 0, 567 +/- 0, 621 +/- 0, 4617 +/- 0, 4536 +/- 0, 4563 +/- 67, 4536 +/- 67]
    // Best gc.allocatedBytes.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0]
  })

  class Item {
    value = 1
  }
})
