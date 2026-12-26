import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformanceAsync } from 'rdtsc/node'
import { Pool } from './Pool'
import { poolRunWait } from './poolRunWait'

describe('poolRunWait perf', () => {
  // The function calcPerformanceAsync adds the time of an await to each measured function. So each measured function
  // makes many calls, beside which this time is small
  const CALLS_COUNT = 100

  it('without pool, on a free pool, and after the calls before it', async () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = poolRunWait
    const pool = new Pool(1)
    // All calls can use the same settled promise, because it does not store the handlers of a call
    const resolved = Promise.resolve(1)
    function getValue() {
      return 1
    }
    function getPromise() {
      return resolved
    }
    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        async () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += await target({ count: 1, func: getValue })
          }
          return sum
        },
        async () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += await target({ pool, count: 1, func: getValue })
          }
          return sum
        },
        async () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += await target({ pool, count: 1, func: getPromise })
          }
          return sum
        },
        async () => {
          const promises: Promise<number>[] = []
          for (let i = 0; i < CALLS_COUNT; i++) {
            promises.push(target({ pool, count: 1, func: getPromise }))
          }
          return Promise.all(promises)
        },
      ],
    })
    console.log(
      '[test][poolRunWait] measured calls without pool, on a free pool, and after the calls before it' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [27033 +/- 1912, 190583 +/- 15193, 215285 +/- 17099, 247416 +/- 14006]
    // gc.allocatedBytes.absoluteDiff: [72160 +/- 0, 339424 +/- 0, 373768 +/- 0, 340064 +/- 0]
  })
})
