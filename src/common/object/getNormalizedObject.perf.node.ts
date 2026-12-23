import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { getNormalizedObject } from './getNormalizedObject'

describe('getNormalizedObject perf', () => {
  // A call on a text lasts a few steps of the counter, so each measured function makes many calls
  const CALLS_COUNT = 100
  // Each measured function copies this many different values, as the callers pass different values
  const VALUES_COUNT = 16
  // The callers keep each copy, to write it into a JSON text
  let output: unknown = null

  function createRepeatedCall(createValue: (index: number) => unknown) {
    const values: unknown[] = []
    for (let i = 0; i < VALUES_COUNT; i++) {
      values.push(createValue(i))
    }
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = getNormalizedObject
    return () => {
      for (let i = 0; i < CALLS_COUNT; i++) {
        output = target(values[i % VALUES_COUNT])
      }
    }
  }

  it('getNormalizedObject on objects of 4 and 12 keys, an array of numbers, and a text', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        // The arguments of a cached function, with an object and an array inside
        createRepeatedCall(index => ({
          url: `https://example.com/items/${index}`,
          method: index % 2 === 0 ? 'GET' : 'POST',
          page: index,
          filter: {
            tags: [`tag${index}`, `tag${index + 1}`],
            archived: index % 2 === 0,
          },
        })),
        createRepeatedCall(index => ({
          width: index,
          name: `value${index}`,
          height: index / 7,
          id: index * 1000,
        })),
        // The same keys, but two of them have no value
        createRepeatedCall(index => ({
          width: null,
          name: `value${index}`,
          height: undefined,
          id: index * 1000,
        })),
        // More keys than the insertion sort takes
        createRepeatedCall(index =>
          Object.fromEntries(
            'l k j i h g f e d c b a'.split(' ').map(o => [o, index]),
          ),
        ),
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
      '[test][getNormalizedObject] measured objects of 4 and 12 keys, an array of numbers, and a text' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // Best cycles.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [140323 +/- 3328, 86735 +/- 2339, 60293 +/- 2747, 274995 +/- 8623, 58394 +/- 2080, 6741 +/- 310]
    // Best gc.allocatedBytes.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [32000 +/- 0, 15200 +/- 0, 13600 +/- 0, 133600 +/- 0, 11200 +/- 0, 0 +/- 0]
  })
})
