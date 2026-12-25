import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { deepCloneJsonLike } from './deepCloneJsonLike'

describe('deepCloneJsonLike perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  // Each measured function copies this many different values, as the callers pass different values
  const VALUES_COUNT = 16
  // The test keeps each copy, as the callers do
  let output: unknown = null

  function createRepeatedCall(createValue: (index: number) => unknown) {
    const values: unknown[] = []
    for (let i = 0; i < VALUES_COUNT; i++) {
      // The copied data comes out of JSON.parse, as JSON data does
      values.push(JSON.parse(JSON.stringify(createValue(i))))
    }
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = deepCloneJsonLike
    return () => {
      for (let i = 0; i < CALLS_COUNT; i++) {
        output = target(values[i % VALUES_COUNT])
      }
    }
  }

  it('deepCloneJsonLike on settings, an array of 8 records, an array of 8 numbers, a text, and null', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        // The settings of an app, with an object and an array inside
        createRepeatedCall(index => ({
          theme: index % 2 === 0 ? 'dark' : 'light',
          font: { family: `font${index}`, size: index },
          columns: [`name${index}`, `size${index}`],
          isOpened: index % 2 === 0,
        })),
        createRepeatedCall(index =>
          Array.from({ length: 8 }, (_, i) => ({
            id: (index + i) * 1000,
            name: `value${index + i}`,
            width: index + i,
            height: (index + i) / 7,
          })),
        ),
        createRepeatedCall(index =>
          Array.from({ length: 8 }, (_, i) => index + i),
        ),
        createRepeatedCall(index => `value${index}`),
        createRepeatedCall(() => null),
      ],
    })
    console.log(
      '[test][deepCloneJsonLike] measured settings, an array of 8 records, an array of 8 numbers, a text, and null' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [107302 +/- 2121, 518476 +/- 20601, 63642 +/- 2145, 6516 +/- 216, 1008 +/- 39]
    // gc.allocatedBytes.absoluteDiff: [29600 +/- 0, 88800 +/- 0, 18400 +/- 0, 0 +/- 0, 0 +/- 0]
  })
})
