import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance, calcPerformanceAsync } from 'rdtsc/node'
import { Pool } from './Pool'
import { poolRunThrow } from './poolRunThrow'

describe('poolRunThrow perf', () => {
  // The time is measured in steps of a counter, and calcPerformanceAsync adds the time of an await to each measured
  // function. Each measured function makes many calls, beside which a step and an await are short
  const CALLS_COUNT = 100

  it('a func that returns a value, without pool and with one', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = poolRunThrow
    const pool = new Pool(1)
    function func() {
      return 1
    }
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += target({ count: 1, func }) as number
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += target({ pool, count: 1, func }) as number
          }
          return sum
        },
      ],
    })
    console.log(
      '[test][poolRunThrow] measured a func that returns a value, without pool and with one' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [9060 +/- 802, 46025 +/- 7075]
    // gc.allocatedBytes.absoluteDiff: [20800 +/- 6885, 50400 +/- 0]
  })

  it('a func that returns a promise', async () => {
    const target = poolRunThrow
    const pool = new Pool(1)
    // All calls can use the same settled promise, because it does not store the handlers of a call
    const resolved = Promise.resolve(1)
    function func() {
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
            sum += await target({ pool, count: 1, func })
          }
          return sum
        },
      ],
    })
    console.log(
      '[test][poolRunThrow] measured a func that returns a promise' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for the second function, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [84141 +/- 3656]
    // gc.allocatedBytes.absoluteDiff: [105760 +/- 0]
  })
})
