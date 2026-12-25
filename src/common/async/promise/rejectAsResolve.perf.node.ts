import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformanceAsync } from 'rdtsc/node'
import { promiseRejected, rejectAsResolve } from './rejectAsResolve'

describe('rejectAsResolve perf', () => {
  // The function calcPerformanceAsync adds the time of an await to each measured function. So each measured function
  // makes many calls, beside which this time is small
  const CALLS_COUNT = 100
  // Each call gets another reason, as each rejection carries an error of its own
  const REASONS_COUNT = 16
  const REASONS = Array.from(
    { length: REASONS_COUNT },
    (_, i) => new Error(`reason ${i}`),
  )

  it('rejectAsResolve in a promise executor and promiseRejected, each awaited', async () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const targetRejectAsResolve = rejectAsResolve
    const targetPromiseRejected = promiseRejected
    // The test puts the error of each call here, so that the engine cannot skip the work of a call
    let output: unknown = null
    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            try {
              await new Promise(resolve => {
                targetRejectAsResolve(resolve, REASONS[i % REASONS_COUNT])
              })
            } catch (error) {
              output = error
            }
          }
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            try {
              await targetPromiseRejected(REASONS[i % REASONS_COUNT])
            } catch (error) {
              output = error
            }
          }
        },
      ],
    })
    console.log(
      '[test][rejectAsResolve] measured rejectAsResolve in a promise executor and promiseRejected' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [88846 +/- 5161, 84698 +/- 5420]
    // gc.allocatedBytes.absoluteDiff: [76224 +/- 0, 49752 +/- 0]
  })
})
