import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance, calcPerformanceAsync } from 'rdtsc/node'
import {
  AbortControllerFast,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'
import { withAbortSignal } from './withAbortSignal'

describe('withAbortSignal perf', () => {
  // The time is measured in steps of a counter, and calcPerformanceAsync adds the time of an await to each measured
  // function. Each measured function makes many calls, beside which a step and an await are short
  const CALLS_COUNT = 100

  const error = new Error('reason')
  // A signal that a caller passes in from outside and that does not abort during the calls
  const abortSignal = new AbortControllerFast().signal
  function func(signal: IAbortSignalFast | null | undefined) {
    return signal == null
  }
  function funcThrow(): boolean {
    throw error
  }
  // A new promise per call, as an async function of a caller gives one
  function funcPromise(signal: IAbortSignalFast | null | undefined) {
    return Promise.resolve(signal == null)
  }
  function onAbort() {}

  it('synchronous calls without a signal, with a signal, with a signal and onAbort, and with a func that throws', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = withAbortSignal
    // The test puts the value or the error of each call here, so that the engine cannot skip the work of a call
    let output: unknown = null
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = target({ func, abortSignal: null })
          }
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = target({ func, abortSignal })
          }
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = target({ func, abortSignal, onAbort })
          }
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            try {
              output = target({ func: funcThrow, abortSignal, onAbort })
            } catch (caught) {
              output = caught
            }
          }
        },
      ],
    })
    console.log(
      '[test][withAbortSignal] measured synchronous calls without a signal, with a signal, with a signal and onAbort, and with a func that throws' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [11692 +/- 1695, 11962 +/- 1792, 78637 +/- 13544, 297763 +/- 58238]
    // gc.allocatedBytes.absoluteDiff: [9600 +/- 0, 9600 +/- 0, 40800 +/- 0, 44800 +/- 0]
  })

  it('awaited calls with a func that returns a promise, with a signal and onAbort', async () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = withAbortSignal
    // The test puts the value of each call here, so that the engine cannot skip the work of a call
    let output: unknown = null
    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = await target({ func: funcPromise, abortSignal, onAbort })
          }
        },
      ],
    })
    console.log(
      '[test][withAbortSignal] measured awaited calls with a func that returns a promise, with a signal and onAbort' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [126317 +/- 24279]
    // gc.allocatedBytes.absoluteDiff: [85752 +/- 0]
  })
})
