import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformanceAsync } from 'rdtsc/node'
import { promiseFinally } from './promiseFinally'

describe('promiseFinally perf', () => {
  // The function calcPerformanceAsync adds the time of an await to each measured function. So each measured function
  // makes many calls, beside which this time is small
  const CALLS_COUNT = 100

  it('a null onFinally, and an onFinally after a resolve and after a rejection', async () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = promiseFinally
    // All calls can use the same settled promises, because these do not store the handlers of a call
    const resolved = Promise.resolve(1)
    const rejected = Promise.reject(new Error('reason'))
    // Without this handler, Node.js would report an unhandled rejection before the first call can handle it
    rejected.catch(() => {})
    const resolvedVoid = Promise.resolve()
    function onFinally() {}
    function onFinallyPromise() {
      return resolvedVoid
    }
    // The test puts the value or the error of each call here, so that the engine cannot skip the work of a call
    let output: unknown = null
    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = await target(resolved, null)
          }
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = await target(resolved, onFinally)
          }
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            try {
              await target(rejected, onFinally)
            } catch (error) {
              output = error
            }
          }
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = await target(resolved, onFinallyPromise)
          }
        },
      ],
    })
    console.log(
      '[test][promiseFinally] measured a null onFinally, and an onFinally after a resolve and after a rejection' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [11726 +/- 625, 26725 +/- 1750, 189022 +/- 8333, 48040 +/- 2910]
    // gc.allocatedBytes.absoluteDiff: [20152 +/- 0, 44952 +/- 0, 44960 +/- 0, 73752 +/- 0]
  })
})
