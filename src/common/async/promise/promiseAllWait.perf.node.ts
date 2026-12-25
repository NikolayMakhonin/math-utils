import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformanceAsync } from 'rdtsc/node'
import { promiseAllWait } from './promiseAllWait'

describe('promiseAllWait perf', () => {
  // The function calcPerformanceAsync adds the time of an await to each measured function, about a tenth of the time of
  // one call. So each measured function makes many calls, beside which this time is small
  const CALLS_COUNT = 100

  it('promiseAllWait on fulfilled promises and on promises with a rejected one', async () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = promiseAllWait
    // All calls can use the same settled promises, because these do not store the handlers of a call
    const promisesFew = [
      Promise.resolve(0),
      Promise.resolve(1),
      Promise.resolve(2),
    ]
    const promisesMany = Array.from({ length: 16 }, (_, i) =>
      Promise.resolve(i),
    )
    const rejected = Promise.reject(new Error('reason'))
    // Without this handler, Node.js would report an unhandled rejection before the first call can handle it
    rejected.catch(() => {})
    const promisesWithRejected = [
      Promise.resolve(0),
      rejected,
      Promise.resolve(2),
    ]
    // The test puts the values or the error of each call here, so that the engine cannot skip the work of a call
    let output: unknown = null
    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = await target(promisesFew)
          }
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = await target(promisesMany)
          }
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            try {
              await target(promisesWithRejected)
            } catch (error) {
              output = error
            }
          }
        },
      ],
    })
    console.log(
      '[test][promiseAllWait] measured 3 and 16 fulfilled promises, and 3 promises with a rejected one' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [352375 +/- 4568, 1476006 +/- 24135, 478069 +/- 935]
    // gc.allocatedBytes.absoluteDiff: [205752 +/- 0, 548992 +/- 0, 205752 +/- 0]
  })
})
