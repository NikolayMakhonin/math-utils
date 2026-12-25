import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { checkJsonLike } from './checkJsonLike'

describe('checkJsonLike perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  // Each measured function checks this many different values, as the callers check different values
  const VALUES_COUNT = 16

  // The checked data comes out of JSON.parse, as JSON data does
  function createValues(createValue: (index: number) => unknown): unknown[] {
    const values: unknown[] = []
    for (let i = 0; i < VALUES_COUNT; i++) {
      values.push(createValue(i))
    }
    return JSON.parse(JSON.stringify(values)) as unknown[]
  }

  function createRepeatedCall(values: unknown[]) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = checkJsonLike
    return () => {
      for (let i = 0; i < CALLS_COUNT; i++) {
        target(values[i % VALUES_COUNT], 'caller')
      }
    }
  }

  it('checkJsonLike on texts, numbers, booleans, null, and plain objects of parsed JSON', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(createValues(index => `value${index}`)),
        createRepeatedCall(
          createValues(index => (index % 2 === 0 ? index * 1000 : index / 7)),
        ),
        createRepeatedCall(createValues(index => index % 2 === 0)),
        createRepeatedCall(createValues(() => null)),
        createRepeatedCall(
          createValues(index => ({ id: index, name: `value${index}` })),
        ),
      ],
    })
    console.log(
      '[test][checkJsonLike] measured every kind of value that passes' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [2349 +/- 355, 2826 +/- 393, 2655 +/- 381, 2142 +/- 317, 19899 +/- 1958]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0]
  })
})
