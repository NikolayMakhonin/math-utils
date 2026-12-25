import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { isPromiseLike } from './isPromiseLike'

describe('isPromiseLike perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  function createRepeatedCall(value: unknown) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = isPromiseLike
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

  it('isPromiseLike on undefined, a number, a string, an object, a promise, a function, and a function with a then method', () => {
    function funcWithThen() {}
    funcWithThen.then = () => {}
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(undefined),
        createRepeatedCall(0),
        createRepeatedCall('value'),
        createRepeatedCall({}),
        createRepeatedCall(Promise.resolve()),
        createRepeatedCall(() => {}),
        createRepeatedCall(funcWithThen),
      ],
    })
    console.log(
      '[test][isPromiseLike] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [243 +/- 0, 450 +/- 39, 450 +/- 39, 783 +/- 0, 540 +/- 0, 783 +/- 0, 702 +/- 0]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0]
  })
})
