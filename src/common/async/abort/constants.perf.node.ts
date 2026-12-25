import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { AbortError } from '@flemist/abort-controller-fast'
import { SUPPRESS_ABORT_ERROR } from './constants'

describe('SUPPRESS_ABORT_ERROR perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  function createRepeatedCall(error: unknown) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = SUPPRESS_ABORT_ERROR
    return () => {
      let rethrownCount = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        try {
          target(error)
        } catch {
          rethrownCount++
        }
      }
      return rethrownCount
    }
  }

  it('SUPPRESS_ABORT_ERROR on an AbortError and on another error', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(new AbortError('aborted')),
        createRepeatedCall(new Error('failed')),
      ],
    })
    console.log(
      '[test][SUPPRESS_ABORT_ERROR] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [2565 +/- 1576, 167076 +/- 109068]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 0 +/- 0]
  })
})
