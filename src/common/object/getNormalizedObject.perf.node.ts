import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import {
  getNormalizedObject,
  type GetNormalizedObjectOptions,
} from './getNormalizedObject'

describe('getNormalizedObject perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  // Each measured function copies this many different values, as the callers pass different values
  const VALUES_COUNT = 16
  // One object for all calls, because the callers create their options once
  const SORT_KEYS: GetNormalizedObjectOptions = { sortKeys: true }
  // The test keeps each copy, as the callers do, which write it into a JSON text
  let output: unknown = null

  function createRepeatedCall(
    createValue: (index: number) => unknown,
    options?: null | GetNormalizedObjectOptions,
  ) {
    const values: unknown[] = []
    for (let i = 0; i < VALUES_COUNT; i++) {
      values.push(createValue(i))
    }
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = getNormalizedObject
    return () => {
      for (let i = 0; i < CALLS_COUNT; i++) {
        output = target(values[i % VALUES_COUNT], options)
      }
    }
  }

  // The arguments of a cached function, with an object and an array inside
  function createRequest(index: number) {
    return {
      url: `https://example.com/items/${index}`,
      method: index % 2 === 0 ? 'GET' : 'POST',
      page: index,
      filter: {
        tags: [`tag${index}`, `tag${index + 1}`],
        archived: index % 2 === 0,
      },
    }
  }

  function createShape(index: number) {
    return {
      width: index,
      name: `value${index}`,
      height: index / 7,
      id: index * 1000,
    }
  }

  // The keys of createShape, but two of them have no value
  function createShapeWithoutSize(index: number) {
    return {
      width: null,
      name: `value${index}`,
      height: undefined,
      id: index * 1000,
    }
  }

  // More keys than the insertion sort takes
  function createDictionary(index: number) {
    return Object.fromEntries(
      'l k j i h g f e d c b a'.split(' ').map(o => [o, index]),
    )
  }

  it('getNormalizedObject on objects of 4 and 12 keys without and with sortKeys, an array of numbers, and a text', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(createRequest),
        createRepeatedCall(createShape),
        createRepeatedCall(createShapeWithoutSize),
        createRepeatedCall(createDictionary),
        createRepeatedCall(createRequest, SORT_KEYS),
        createRepeatedCall(createShape, SORT_KEYS),
        createRepeatedCall(createShapeWithoutSize, SORT_KEYS),
        createRepeatedCall(createDictionary, SORT_KEYS),
        createRepeatedCall(index => [
          index,
          index + 1,
          index + 2,
          index + 3,
          index + 4,
          index + 5,
          index + 6,
          index + 7,
        ]),
        createRepeatedCall(index => `value${index}`),
      ],
    })
    console.log(
      '[test][getNormalizedObject] measured objects of 4 and 12 keys without and with sortKeys' +
        ', an array of numbers, and a text' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [124383 +/- 2543, 72007 +/- 2254, 47284 +/- 2021, 198007 +/- 8916, 135831 +/- 5172,
    // 83604 +/- 3913, 58327 +/- 2890, 267814 +/- 11062, 55269 +/- 2017, 6417 +/- 331]
    // gc.allocatedBytes.absoluteDiff: [32000 +/- 0, 13600 +/- 0, 13600 +/- 0, 39200 +/- 0, 32000 +/- 0, 15200 +/- 0,
    // 13600 +/- 0, 133600 +/- 0, 11200 +/- 0, 0 +/- 0]
  })
})
