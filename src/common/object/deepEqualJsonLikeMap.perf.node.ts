import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { deepEqualJsonLikeMap } from './deepEqualJsonLikeMap'

type Values = Record<string, unknown>

describe('deepEqualJsonLikeMap perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  // Each measured function compares this many different pairs of maps, as the callers pass different maps
  const PAIRS_COUNT = 16
  const VALUES_COUNT = 8

  // The values come out of JSON.parse, as JSON data does
  function createMap(values: Values): Map<string, unknown> {
    return new Map(Object.entries(JSON.parse(JSON.stringify(values)) as Values))
  }

  function createRepeatedCall(createPair: (index: number) => [Values, Values]) {
    const pairs = Array.from({ length: PAIRS_COUNT }, (_, i) => {
      const [a, b] = createPair(i)
      return { a: createMap(a), b: createMap(b) }
    })
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = deepEqualJsonLikeMap
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        const { a, b } = pairs[i % PAIRS_COUNT]
        if (target(a, b)) {
          count++
        }
      }
      return count
    }
  }

  function createValues(createValue: (i: number) => unknown): Values {
    return Object.fromEntries(
      Array.from({ length: VALUES_COUNT }, (_, i) => [
        `key${i}`,
        createValue(i),
      ]),
    )
  }

  function createNumbers(index: number) {
    return createValues(i => index + i)
  }

  // The settings of an app, with an object and an array inside
  function createSettingsList(index: number) {
    return createValues(i => ({
      theme: i % 2 === 0 ? 'dark' : 'light',
      font: { family: `font${index + i}`, size: index + i },
      columns: [`name${index + i}`, `size${index + i}`],
      isOpened: index % 2 === 0,
    }))
  }

  it('deepEqualJsonLikeMap on maps of 8 numbers and of 8 settings', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(index => [
          createNumbers(index),
          createNumbers(index),
        ]),
        createRepeatedCall(index => [
          createSettingsList(index),
          createSettingsList(index),
        ]),
        // The last value differs
        createRepeatedCall(index => [
          createNumbers(index),
          { ...createNumbers(index), key7: -1 },
        ]),
        // The second map has one key more
        createRepeatedCall(index => [
          createNumbers(index),
          { ...createNumbers(index), key8: 1 },
        ]),
        // Equal, because a null value counts as an absent key
        createRepeatedCall(index => [
          createNumbers(index),
          { ...createNumbers(index), key8: null },
        ]),
        // Equal too, but each map holds a key that the other one lacks
        createRepeatedCall(index => [
          { ...createNumbers(index), key8: null },
          { ...createNumbers(index), key9: null },
        ]),
      ],
    })
    console.log(
      '[test][deepEqualJsonLikeMap] measured maps of 8 numbers and of 8 settings' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [57981 +/- 3036, 741504 +/- 13196, 67080 +/- 4259, 73686 +/- 10279, 62409 +/- 9033,
    // 83973 +/- 1510]
    // gc.allocatedBytes.absoluteDiff: [51200 +/- 0, 51200 +/- 0, 51200 +/- 0, 57600 +/- 0, 57600 +/- 0, 57600 +/- 0]
  })
})
