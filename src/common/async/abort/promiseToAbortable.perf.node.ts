import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformanceAsync } from 'rdtsc/node'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { promiseToAbortable } from './promiseToAbortable'

describe('promiseToAbortable perf', () => {
  // The function calcPerformanceAsync adds the time of an await to each measured function. So each measured function
  // makes many calls, beside which this time is small
  const CALLS_COUNT = 100
  // Each call gets another of 16 settled promises, as callers pass the promises of the work that they run
  const PROMISES_COUNT = 16

  it('without a signal, with a signal and a resolved or a rejected promise, and with an aborted signal', async () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = promiseToAbortable
    const resolved = Array.from({ length: PROMISES_COUNT }, (_, i) =>
      Promise.resolve(i),
    )
    const rejected = Array.from({ length: PROMISES_COUNT }, (_, i) => {
      const promise = Promise.reject(new Error(`reason ${i}`))
      // Without this handler, Node.js would report an unhandled rejection before the first call can handle it
      promise.catch(() => {})
      return promise
    })
    // A signal that never aborts, to which each call subscribes and from which it unsubscribes
    const { signal } = new AbortControllerFast()
    const abortControllerAborted = new AbortControllerFast()
    abortControllerAborted.abort(new Error('abort'))
    const signalAborted = abortControllerAborted.signal
    // The test puts the value or the error of each call here, so that the engine cannot skip the work of a call
    let output: unknown = null
    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = await target(null, resolved[i % PROMISES_COUNT])
          }
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = await target(signal, resolved[i % PROMISES_COUNT])
          }
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            try {
              await target(signal, rejected[i % PROMISES_COUNT])
            } catch (error) {
              output = error
            }
          }
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            try {
              await target(signalAborted, resolved[i % PROMISES_COUNT])
            } catch (error) {
              output = error
            }
          }
        },
      ],
    })
    console.log(
      '[test][promiseToAbortable] measured no signal, a signal with a resolved and a rejected promise, and an aborted signal' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [13221 +/- 297, 77567 +/- 2887, 179877 +/- 11557, 280024 +/- 11037]
    // gc.allocatedBytes.absoluteDiff: [20152 +/- 0, 90552 +/- 0, 119360 +/- 0, 113760 +/- 0]
  })
})
