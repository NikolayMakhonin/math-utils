import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance, calcPerformanceAsync } from 'rdtsc/node'
import {
  AbortControllerFast,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'
import { useAbortController } from './useAbortController'

describe('useAbortController perf', () => {
  // The time is measured in steps of a counter, and calcPerformanceAsync adds the time of an await to each measured
  // function. Each measured function makes many calls, beside which a step and an await are short
  const CALLS_COUNT = 100

  const error = new Error('reason')
  function func(abortSignal: IAbortSignalFast) {
    return abortSignal.aborted
  }
  function funcThrow(): boolean {
    throw error
  }
  // A new promise per call, as an async function of a caller gives one
  function funcPromise(abortSignal: IAbortSignalFast) {
    return Promise.resolve(abortSignal.aborted)
  }
  function funcReject(): Promise<boolean> {
    return Promise.reject(error)
  }

  it('synchronous calls with a func that returns a value and with one that throws, and the controller with its abort alone', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = useAbortController
    // The test puts the value or the error of each call here, so that the engine cannot skip the work of a call
    let output: unknown = null
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = target(func)
          }
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            try {
              output = target(funcThrow)
            } catch (caught) {
              output = caught
            }
          }
        },
        // The controller and its abort alone, which every call makes
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            const abortController = new AbortControllerFast()
            abortController.abort()
            output = abortController.signal
          }
        },
      ],
    })
    console.log(
      '[test][useAbortController] measured synchronous calls with a func that returns a value and with one that throws, and the controller with its abort alone' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [1530873 +/- 144497, 1924406 +/- 134295, 1196363 +/- 72916]
    // gc.allocatedBytes.absoluteDiff: [104800 +/- 0, 108800 +/- 0, 80000 +/- 0]
  })

  it('awaited calls with a func that returns a promise that resolves and one that rejects', async () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = useAbortController
    // The test puts the value or the error of each call here, so that the engine cannot skip the work of a call
    let output: unknown = null
    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = await target(funcPromise)
          }
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            try {
              await target(funcReject)
            } catch (caught) {
              output = caught
            }
          }
        },
      ],
    })
    console.log(
      '[test][useAbortController] measured awaited calls with a func that returns a promise that resolves and one that rejects' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [2614843 +/- 305608, 3060192 +/- 378481]
    // gc.allocatedBytes.absoluteDiff: [143352 +/- 0, 149752 +/- 0]
  })
})
