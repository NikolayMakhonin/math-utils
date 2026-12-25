import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance, calcPerformanceAsync } from 'rdtsc/node'
import { runWithFinally } from './runWithFinally'

describe('runWithFinally perf', () => {
  // The time is measured in steps of a counter, and calcPerformanceAsync adds the time of an await to each measured
  // function. Each measured function makes many calls, beside which a step and an await are short
  const CALLS_COUNT = 100

  const error = new Error('reason')
  function init() {
    return 1
  }
  function func(context: number | undefined) {
    return context
  }
  function funcThrow(): number {
    throw error
  }
  function onFinally() {}

  it('synchronous calls without and with onFinally and init, and with a func that throws', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = runWithFinally
    // The test puts the value or the error of each call here, so that the engine cannot skip the work of a call
    let output: unknown = null
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = target(null, func, null)
          }
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = target(null, func, onFinally)
          }
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = target(init, func, onFinally)
          }
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            try {
              output = target(null, funcThrow, onFinally)
            } catch (caught) {
              output = caught
            }
          }
        },
      ],
    })
    console.log(
      '[test][runWithFinally] measured synchronous calls without and with onFinally and init, and with a func that throws' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [13559 +/- 3269, 22379 +/- 5158, 22505 +/- 5163, 185944 +/- 53455]
    // gc.allocatedBytes.absoluteDiff: [8800 +/- 0, 8800 +/- 0, 8800 +/- 0, 12800 +/- 0]
  })

  it('awaited calls with a func, an init, and an onFinally that return a promise, and with a func that throws before such an onFinally', async () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = runWithFinally
    // All calls can use the same settled promises, because these do not store the handlers of a call
    const resolved = Promise.resolve(1)
    const resolvedVoid = Promise.resolve()
    function initPromise() {
      return resolved
    }
    function funcPromise() {
      return resolved
    }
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
            output = await target(null, funcPromise, onFinally)
          }
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = await target(initPromise, func, onFinally)
          }
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = await target(null, func, onFinallyPromise)
          }
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            try {
              await target(null, funcThrow, onFinallyPromise)
            } catch (caught) {
              output = caught
            }
          }
        },
      ],
    })
    console.log(
      '[test][runWithFinally] measured awaited calls with a func, an init, and an onFinally that return a promise, and with a func that throws before such an onFinally' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [64842 +/- 4981, 54790 +/- 5637, 55195 +/- 4491, 367609 +/- 31464]
    // gc.allocatedBytes.absoluteDiff: [53760 +/- 0, 44160 +/- 0, 44160 +/- 0, 48168 +/- 0]
  })
})
