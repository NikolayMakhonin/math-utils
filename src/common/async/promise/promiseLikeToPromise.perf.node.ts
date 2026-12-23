import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { promiseLikeToPromise } from './promiseLikeToPromise'

describe('promiseLikeToPromise perf', () => {
  // A call lasts a few steps of the counter, so each measured function makes many calls
  const CALLS_COUNT = 100
  // Each call gets another of 16 inputs of its kind, as callers pass the results of the functions that they run
  const INPUTS_COUNT = 16
  const PROMISES = Array.from({ length: INPUTS_COUNT }, (_, i) =>
    Promise.resolve(i),
  )
  const VALUES = Array.from({ length: INPUTS_COUNT }, (_, i) => i)
  const THENABLES = Array.from({ length: INPUTS_COUNT }, (_, i) => ({
    then(onFulfilled: (value: number) => void) {
      onFulfilled(i)
    },
  }))
  // The callers keep each result to return or await it
  const RESULTS_PROMISES: unknown[] = Array.from({ length: CALLS_COUNT })
  const RESULTS_VALUES: unknown[] = Array.from({ length: CALLS_COUNT })
  const RESULTS_THENABLES: unknown[] = Array.from({ length: CALLS_COUNT })

  it('a promise, a value, and an object with a then method', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = promiseLikeToPromise
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            RESULTS_PROMISES[i] = target(PROMISES[i % INPUTS_COUNT])
          }
          return RESULTS_PROMISES
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            RESULTS_VALUES[i] = target(VALUES[i % INPUTS_COUNT])
          }
          return RESULTS_VALUES
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            RESULTS_THENABLES[i] = target<unknown>(THENABLES[i % INPUTS_COUNT])
          }
          return RESULTS_THENABLES
        },
      ],
    })
    console.log(
      '[test][promiseLikeToPromise] measured a promise, a value, and an object with a then method' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // Best cycles.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [1170 +/- 235, 3267 +/- 335, 11564 +/- 957]
    // Best gc.allocatedBytes.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [0 +/- 0, 0 +/- 0, 31200 +/- 0]
  })
})
