import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { converterStringToBuffer } from './converterStringToBuffer'

describe('converterStringToBuffer perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  it('to and from with a short text and with a long one', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the functions directly
    const { to, from } = converterStringToBuffer
    // The test puts the result of each call here, so that the engine cannot skip the work of a call
    let output: unknown = null

    function createCalls(text: string) {
      const bytes = to(text)
      return [
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = to(text)
          }
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = from(bytes)
          }
        },
      ]
    }

    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        ...createCalls('a short text'),
        ...createCalls('a long text with an ä, '.repeat(500)),
      ],
    })
    console.log(
      '[test][converterStringToBuffer] measured to and from with a short text and with a long one' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [120485 +/- 6942, 36045 +/- 2366, 3870074 +/- 241930, 6446176 +/- 224220]
    // The allocated memory does not include the bytes of the arrays that `to` gives:
    // gc.allocatedBytes.absoluteDiff: [18400 +/- 0, 3200 +/- 0, 18400 +/- 0, 1168976 +/- 0]
  })
})
