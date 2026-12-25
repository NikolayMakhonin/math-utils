import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { compareJsonLike } from './compareJsonLike'

type Pair = [unknown, unknown]

describe('compareJsonLike perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  // Each measured function compares this many different pairs of values, as the callers pass different values
  const PAIRS_COUNT = 16
  const SORTED_COUNT = 32

  // The compared data comes out of JSON.parse, as JSON data does
  function parse<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T
  }

  function createRepeatedCall(createPair: (index: number) => Pair) {
    const pairs = Array.from({ length: PAIRS_COUNT }, (_, i) =>
      parse(createPair(i)),
    )
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = compareJsonLike
    return () => {
      let sum = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        const pair = pairs[i % PAIRS_COUNT]
        sum += target(pair[0], pair[1])
      }
      return sum
    }
  }

  function createRecord(index: number) {
    return {
      id: index * 1000,
      name: `value${index}`,
      width: index,
      height: index / 7,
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

  function createNumbers(index: number) {
    return Array.from({ length: 8 }, (_, i) => index + i)
  }

  function createSort() {
    // The multiplication by 7 mixes the records, because 7 and 32 have no common divisor
    const records = parse(
      Array.from({ length: SORTED_COUNT }, (_, i) =>
        createRecord((i * 7) % SORTED_COUNT),
      ),
    )
    const target = compareJsonLike
    return () => {
      const list = [...records]
      list.sort(target)
      return list
    }
  }

  it('compareJsonLike on texts, numbers, arrays, objects, and a sort of 32 records', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(index => [`value${index}`, `value${index + 1}`]),
        createRepeatedCall(index => [index, index + 1]),
        createRepeatedCall(index => [null, `value${index}`]),
        // Equal arrays, and after them equal settings
        createRepeatedCall(index => [
          createNumbers(index),
          createNumbers(index),
        ]),
        createRepeatedCall(index => [
          createSettings(index),
          createSettings(index),
        ]),
        createRepeatedCall(index => [
          createRecord(index),
          createRecord(index + 1),
        ]),
        createSort(),
      ],
    })
    console.log(
      '[test][compareJsonLike] measured texts, numbers, arrays, objects, and a sort of 32 records' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [4419 +/- 205, 10827 +/- 707, 12258 +/- 615, 8829 +/- 615, 90279 +/- 8426, 67610 +/- 3843,
    // 86900 +/- 5236]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 3200 +/- 0, 5120 +/- 0]
  })
})
