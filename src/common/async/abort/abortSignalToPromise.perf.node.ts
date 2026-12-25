import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { abortSignalToPromise } from './abortSignalToPromise'

describe('abortSignalToPromise perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  // A constant options object, as code on a hot path passes, so that no call allocates one
  const OPTIONS_DONT_THROW = { dontThrow: true }

  function ignore() {}

  it('a null signal, an aborted signal with and without dontThrow, and a signal that is not aborted yet', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = abortSignalToPromise
    const abortControllerAborted = new AbortControllerFast()
    abortControllerAborted.abort(new Error('reason'))
    const signalAborted = abortControllerAborted.signal
    // The test keeps the promises and the controllers, as the callers do until the abort
    const promises: Promise<void>[] = []
    const abortControllers: AbortControllerFast[] = []
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            promises[i] = target(null)
          }
          return promises
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            promises[i] = target(signalAborted, OPTIONS_DONT_THROW)
          }
          return promises
        },
        // A promise that rejects needs a handler. In real code, it is an await of the caller. Here, the numbers include
        // the cost of adding a handler
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            promises[i] = target(signalAborted).then(undefined, ignore)
          }
          return promises
        },
        // Each call gets a new controller, because a signal that is not aborted would store the callbacks of all calls.
        // This function only creates the controllers, and the next one also makes the calls. The difference between
        // them is the cost of the calls
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            abortControllers[i] = new AbortControllerFast()
          }
          return abortControllers
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            const abortController = new AbortControllerFast()
            abortControllers[i] = abortController
            promises[i] = target(abortController.signal)
          }
          return promises
        },
      ],
    })
    console.log(
      '[test][abortSignalToPromise] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [17110 +/- 1456, 30479 +/- 2299, 272799 +/- 5485, 6059 +/- 439, 50421 +/- 3770]
    // gc.allocatedBytes.absoluteDiff: [26400 +/- 0, 42400 +/- 0, 58400 +/- 0, 8000 +/- 0, 70400 +/- 0]
  })
})
