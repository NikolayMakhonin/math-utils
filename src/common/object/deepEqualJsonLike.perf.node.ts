import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { deepEqualJsonLike } from './deepEqualJsonLike'

type Pair = [unknown, unknown]

describe('deepEqualJsonLike perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  // Each measured function compares this many different pairs of values, as the callers pass different values
  const PAIRS_COUNT = 16

  function createRepeatedCall(createPair: (index: number) => Pair) {
    const pairs: Pair[] = []
    for (let i = 0; i < PAIRS_COUNT; i++) {
      // The compared data comes out of JSON.parse, as JSON data does
      pairs.push(JSON.parse(JSON.stringify(createPair(i))) as Pair)
    }
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = deepEqualJsonLike
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        const pair = pairs[i % PAIRS_COUNT]
        if (target(pair[0], pair[1])) {
          count++
        }
      }
      return count
    }
  }

  // The settings of an app, with an object and an array inside
  function createSettings(index: number) {
    return {
      theme: index % 2 === 0 ? 'dark' : 'light',
      font: { family: `font${index}`, size: index },
      columns: [`name${index}`, `size${index}`],
      isOpened: index % 2 === 0,
    }
  }

  function createRecords(index: number) {
    return Array.from({ length: 8 }, (_, i) => ({
      id: (index + i) * 1000,
      name: `value${index + i}`,
      width: index + i,
      height: (index + i) / 7,
    }))
  }

  function createNumbers(index: number) {
    return Array.from({ length: 8 }, (_, i) => index + i)
  }

  it('deepEqualJsonLike on settings, arrays of 8 records and of 8 numbers, and texts', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(index => [
          createSettings(index),
          createSettings(index),
        ]),
        // The last property differs
        createRepeatedCall(index => [
          createSettings(index),
          { ...createSettings(index), isOpened: index % 2 !== 0 },
        ]),
        // Equal, because null equals an absent property
        createRepeatedCall(index => [
          createSettings(index),
          { ...createSettings(index), title: null },
        ]),
        createRepeatedCall(index => [
          createRecords(index),
          createRecords(index),
        ]),
        createRepeatedCall(index => [
          createNumbers(index),
          createNumbers(index),
        ]),
        createRepeatedCall(index => [`value${index}`, `value${index}`]),
      ],
    })
    console.log(
      '[test][deepEqualJsonLike] measured settings, arrays of 8 records and of 8 numbers, and texts' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [78993 +/- 1655, 81549 +/- 2458, 84276 +/- 2845, 372393 +/- 794, 10602 +/- 39, 1323 +/- 0]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 0 +/- 0, 25600 +/- 0, 0 +/- 0, 0 +/- 0]
  })
})
