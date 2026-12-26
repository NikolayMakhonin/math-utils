import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { mapObjectConverter } from './mapObjectConverter'

describe('mapObjectConverter perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  it('to and from with 10 keys', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the functions directly
    const { to, from } = mapObjectConverter
    const map = new Map<string, unknown>()
    for (let i = 0; i < 10; i++) {
      map.set(`key${i}`, i)
    }
    const obj = Object.fromEntries(map)
    // The test puts the result of each call here, so that the engine cannot skip the work of a call
    let output: unknown = null
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = to(map)
          }
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = from(obj)
          }
        },
      ],
    })
    console.log(
      '[test][mapObjectConverter] measured to and from with 10 keys' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [90689 +/- 2493, 114442 +/- 12057]
    // gc.allocatedBytes.absoluteDiff: [25600 +/- 0, 93600 +/- 0]
  })
})
