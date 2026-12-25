import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { fixStackTrace } from './fixStackTrace'

describe('fixStackTrace perf', () => {
  it('a call that returns, one that throws an error, and one that throws another value', () => {
    const returning = fixStackTrace((value: number) => value + 1)
    const throwingError = fixStackTrace(() => {
      throw new Error('reason')
    })
    const throwingValue = fixStackTrace(() => {
      throw 'reason'
    })
    // The test puts the value or the error of each call here, so that the engine cannot skip the work of a call
    let output: unknown = null
    // Vitest sets Error.prepareStackTrace to map every stack through its source maps, which a bundle does not do. This
    // mapping made a call of getStackTrace about 5 times as slow
    const { prepareStackTrace } = Error
    Error.prepareStackTrace = undefined
    try {
      const result = calcPerformance({
        time: 5000,
        timeGc: 1000,
        funcs: [
          () => {},
          // One call lasts many steps of the counter that measures the time, so each measured function makes only one
          () => {
            output = returning(1)
          },
          () => {
            try {
              throwingError()
            } catch (error) {
              output = error
            }
          },
          () => {
            try {
              throwingValue()
            } catch (error) {
              output = error
            }
          },
        ],
      })
      console.log(
        '[test][fixStackTrace] measured every path' +
          `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
      )
      // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95%
      // interval:
      // cycles.absoluteDiff: [32276 +/- 206, 67157 +/- 521, 68497 +/- 493]
      // gc.allocatedBytes.absoluteDiff: [6312 +/- 0, 11264 +/- 0, 11216 +/- 0]
    } finally {
      Error.prepareStackTrace = prepareStackTrace
    }
  })
})
