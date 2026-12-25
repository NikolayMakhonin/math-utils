import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { getJsonKey } from './getJsonKey'

describe('getJsonKey perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  // Each measured function gets this many different values, as the callers pass different values
  const VALUES_COUNT = 16
  // The test looks up every result in this set, so that the engine cannot skip the work of making the result
  const RESULTS = new Set<string>()

  function createRepeatedCall(createValue: (index: number) => unknown) {
    const values: unknown[] = []
    for (let i = 0; i < VALUES_COUNT; i++) {
      values.push(createValue(i))
      RESULTS.add(getJsonKey(values[i]))
    }
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = getJsonKey
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        if (RESULTS.has(target(values[i % VALUES_COUNT]))) {
          count++
        }
      }
      return count
    }
  }

  it('getJsonKey on a text, a flat object, and an object with an object and an array inside', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(index => `user${index}`),
        createRepeatedCall(index => ({
          url: `https://example.com/items/${index}`,
          page: index,
        })),
        createRepeatedCall(index => ({
          user: `user${index}`,
          filter: { tags: [`tag${index}`, `tag${index + 1}`], limit: index },
        })),
      ],
    })
    console.log(
      '[test][getJsonKey] measured a text, a flat object, and an object with an object and an array inside' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [48437 +/- 142, 165543 +/- 3755, 296253 +/- 4369]
    // gc.allocatedBytes.absoluteDiff: [2400 +/- 0, 18400 +/- 0, 38400 +/- 0]
  })
})
