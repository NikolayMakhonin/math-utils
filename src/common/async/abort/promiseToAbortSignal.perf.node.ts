import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance, calcPerformanceAsync } from 'rdtsc/node'
import type { IAbortSignalFast } from '@flemist/abort-controller-fast'
import { promiseToAbortSignal } from './promiseToAbortSignal'

describe('promiseToAbortSignal perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  // The executor of a promise that stays pending, as the promise of a caller does while the caller waits
  function leavePending() {}

  it('promiseToAbortSignal on a pending promise', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = promiseToAbortSignal
    // Each call gets a new promise, because a pending promise would store the handlers of all calls. One measured
    // function only creates such promises, and the next one also makes the calls. The difference between them is the
    // cost of the calls
    const promises: Promise<unknown>[] = []
    // The test keeps each signal, as the callers do while they wait for the promise
    const signals: IAbortSignalFast[] = []
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            promises[i] = new Promise(leavePending)
          }
          return promises
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            signals[i] = target(new Promise(leavePending))
          }
          return signals
        },
      ],
    })
    console.log(
      '[test][promiseToAbortSignal] measured the creation of pending promises, and the same with the call' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [1922 +/- 1, 6190 +/- 386]
    // gc.allocatedBytes.absoluteDiff: [4800 +/- 0, 43144 +/- 0]
  })

  it('promiseToAbortSignal on a promise that resolves and on one that rejects', async () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = promiseToAbortSignal
    const error = new Error('reason')
    // The test keeps each signal, as the callers do while they wait for the promise
    const signals: IAbortSignalFast[] = []
    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            signals[i] = target(Promise.resolve(i))
          }
          // During this wait, all the signals abort
          await Promise.resolve()
          return signals
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            signals[i] = target(Promise.reject(error))
          }
          await Promise.resolve()
          return signals
        },
      ],
    })
    console.log(
      '[test][promiseToAbortSignal] measured calls with promises that resolve and with promises that reject, up to the abort of the signals' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [15343 +/- 1174, 244680 +/- 14331]
    // gc.allocatedBytes.absoluteDiff: [38016 +/- 0, 44424 +/- 0]
  })
})
