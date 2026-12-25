import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance, calcPerformanceAsync } from 'rdtsc/node'
import { Locker, LockerWithId } from './Locker'

describe('Locker perf', () => {
  // The time is measured in steps of a counter, and calcPerformanceAsync adds the time of an await to each measured
  // function. Each measured function makes many calls, beside which a step and an await are short
  const CALLS_COUNT = 100
  const IDS_COUNT = 16

  it('handlers that return no promise, on a free lock', () => {
    const locker = new Locker()
    const lockerWithId = new LockerWithId<number>()
    let handlersCount = 0
    function handler() {
      handlersCount++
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
            sum += locker.lock(handler) as number
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += lockerWithId.lock(i % IDS_COUNT, handler) as number
          }
          return sum
        },
      ],
    })
    console.log(
      '[test][Locker] measured handlers that return no promise, on a free lock' +
        `\nresult:\n${inspect(result, { depth: null })}\nhandlersCount: ${handlersCount}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [5106 +/- 794, 21909 +/- 571]
    // gc.allocatedBytes.absoluteDiff: [4000 +/- 0, 4000 +/- 0]
  })

  it('handlers that return a promise, awaited one by one and all at once', async () => {
    const locker = new Locker()
    const lockerWithId = new LockerWithId<number>()
    // All calls can use the same settled promise, because it does not store the handlers of a call
    const resolved = Promise.resolve(1)
    function handler() {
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
            sum += await locker.lock(handler)
          }
          return sum
        },
        // Every call but the first one waits for the call before it
        async () => {
          const promises: Promise<number>[] = []
          for (let i = 0; i < CALLS_COUNT; i++) {
            promises.push(locker.lock(handler))
          }
          return Promise.all(promises)
        },
        async () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += await lockerWithId.lock(i % IDS_COUNT, handler)
          }
          return sum
        },
        async () => {
          const promises: Promise<number>[] = []
          for (let i = 0; i < CALLS_COUNT; i++) {
            promises.push(lockerWithId.lock(1, handler))
          }
          return Promise.all(promises)
        },
      ],
    })
    console.log(
      '[test][Locker] measured handlers that return a promise, awaited one by one and all at once' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [30185 +/- 1288, 62248 +/- 12912, 50147 +/- 2901, 63103 +/- 12211]
    // gc.allocatedBytes.absoluteDiff: [48968 +/- 0, 103912 +/- 0, 48976 +/- 0, 103912 +/- 0]
  })
})
