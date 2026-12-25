import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { WeakOrMapFull } from './WeakOrMapFull'

describe('WeakOrMapFull perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  // The map holds these objects only weakly, and calcPerformance runs the garbage collector during the measurement.
  // Without the constants, it would collect the objects
  const KEY_OBJECT = {}
  const VALUE_OBJECT = {}

  function createRepeatedGet(value: unknown) {
    const map = new WeakOrMapFull<string, unknown>()
    map.set('key', value)
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        if (map.get('key') != null) {
          count++
        }
      }
      return count
    }
  }

  function createRepeatedHas(value: unknown) {
    const map = new WeakOrMapFull<string, unknown>()
    map.set('key', value)
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        if (map.has('key')) {
          count++
        }
      }
      return count
    }
  }

  function createRepeatedSet(key: unknown, value: unknown) {
    const map = new WeakOrMapFull<unknown, unknown>()
    return () => {
      for (let i = 0; i < CALLS_COUNT; i++) {
        map.set(key, value)
      }
    }
  }

  // Each call of delete follows a call of set, because without it, only the first one would find something to delete
  function createRepeatedSetDelete(value: unknown) {
    const map = new WeakOrMapFull<string, unknown>()
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        map.set('key', value)
        if (map.delete('key')) {
          count++
        }
      }
      return count
    }
  }

  it('get, has, set, and delete with an object value and a string value', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedGet(VALUE_OBJECT),
        createRepeatedGet('value'),
        createRepeatedHas(VALUE_OBJECT),
        createRepeatedHas('value'),
        createRepeatedSet('key', VALUE_OBJECT),
        createRepeatedSet(KEY_OBJECT, VALUE_OBJECT),
        createRepeatedSet('key', 'value'),
        createRepeatedSetDelete(VALUE_OBJECT),
        createRepeatedSetDelete('value'),
      ],
    })
    console.log(
      '[test][WeakOrMapFull] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [9954 +/- 838, 4284 +/- 471, 10125 +/- 1252, 7632 +/- 777, 83705 +/- 5345, 91955 +/- 5794,
    // 12231 +/- 1341, 116951 +/- 5226, 33174 +/- 2662]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 8400 +/- 0, 11600 +/- 0, 0 +/- 0,
    // 8400 +/- 0, 0 +/- 0]
    // gc.allocatedInOldGenerationBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 7200 +/- 0, 7200 +/- 0,
    // 0 +/- 0, 22400 +/- 0, 15200 +/- 0]
  })
})
