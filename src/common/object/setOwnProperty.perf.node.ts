import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { setOwnProperty } from './setOwnProperty'

describe('setOwnProperty perf', () => {
  // The keys of a record of JSON, which the JSON helpers of the library set on a new object when they copy it
  const KEYS = [
    'id',
    'name',
    'type',
    'value',
    'date',
    'items',
    'count',
    'enabled',
  ]
  // The time is measured in steps of a counter. Each measured function fills many objects, so that it lasts many steps
  const OBJECTS_COUNT = 100
  // The test puts each filled object here, so that the engine cannot skip the work of filling it
  let objectLast: Record<string, unknown> = {}

  function createRepeatedFill(keys: string[]) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = setOwnProperty
    return () => {
      for (let i = 0; i < OBJECTS_COUNT; i++) {
        const obj: Record<string, unknown> = {}
        for (let j = 0, len = keys.length; j < len; j++) {
          target(obj, keys[j], i)
        }
        objectLast = obj
      }
      return objectLast
    }
  }

  it('setOwnProperty filling new objects with the 8 keys of a record, and with the key __proto__', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedFill(KEYS),
        createRepeatedFill(['__proto__']),
      ],
    })
    console.log(
      '[test][setOwnProperty] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [62957 +/- 26622, 124009 +/- 54547]
    // gc.allocatedBytes.absoluteDiff: [16000 +/- 0, 11200 +/- 0]
  })
})
