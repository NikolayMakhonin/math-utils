import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { getStackTrace } from './getStackTrace'

describe('getStackTrace perf', () => {
  it('getStackTrace from a function', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = getStackTrace
    // Vitest sets Error.prepareStackTrace to map every stack through its source maps, which a bundle does not do. With
    // this mapping, a call took 207019 cycles, and without it 39245
    const { prepareStackTrace } = Error
    Error.prepareStackTrace = undefined
    try {
      const result = calcPerformance({
        time: 5000,
        timeGc: 1000,
        funcs: [
          () => {},
          // One call lasts many steps of the counter that measures the time, so the measured function makes only one
          () => target(),
        ],
      })
      console.log(
        '[test][getStackTrace] measured a call from a function' +
          `\nresult:\n${inspect(result, { depth: null })}\n`,
      )
      // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95%
      // interval:
      // cycles.absoluteDiff: [35423 +/- 7794]
      // gc.allocatedBytes.absoluteDiff: [6048 +/- 0]
    } finally {
      Error.prepareStackTrace = prepareStackTrace
    }
  })
})
