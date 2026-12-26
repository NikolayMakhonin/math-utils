import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { setArrayConverter } from './setArrayConverter'

describe('setArrayConverter perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  it('to and from with 10 values', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the functions directly
    const { to, from } = setArrayConverter
    const array = Array.from({ length: 10 }, (_, i) => `value${i}`)
    const set = new Set(array)
    // The test puts the result of each call here, so that the engine cannot skip the work of a call
    let output: unknown = null
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = to(set)
          }
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = from(array)
          }
        },
      ],
    })
    console.log(
      '[test][setArrayConverter] measured to and from with 10 values' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [8688 +/- 606, 79449 +/- 3589]
    // gc.allocatedBytes.absoluteDiff: [12800 +/- 0, 59200 +/- 0]
  })
})
