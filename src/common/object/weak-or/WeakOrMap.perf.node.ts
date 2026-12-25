import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { WeakOrMap } from './WeakOrMap'

describe('WeakOrMap perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  function createRepeatedGet(key: unknown) {
    const map = new WeakOrMap<unknown, number>()
    map.set(key, 1)
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        if (map.get(key) != null) {
          count++
        }
      }
      return count
    }
  }

  function createRepeatedHas(key: unknown) {
    const map = new WeakOrMap<unknown, number>()
    map.set(key, 1)
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        if (map.has(key)) {
          count++
        }
      }
      return count
    }
  }

  function createRepeatedSet(key: unknown) {
    const map = new WeakOrMap<unknown, number>()
    return () => {
      for (let i = 0; i < CALLS_COUNT; i++) {
        map.set(key, i)
      }
    }
  }

  // Each call of delete follows a call of set, because without it, only the first one would find something to delete
  function createRepeatedSetDelete(key: unknown) {
    const map = new WeakOrMap<unknown, number>()
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        map.set(key, i)
        if (map.delete(key)) {
          count++
        }
      }
      return count
    }
  }

  it('get, has, set, and delete with an object key and a string key', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedGet({}),
        createRepeatedGet('key'),
        createRepeatedHas({}),
        createRepeatedHas('key'),
        createRepeatedSet({}),
        createRepeatedSet('key'),
        createRepeatedSetDelete({}),
        createRepeatedSetDelete('key'),
      ],
    })
    console.log(
      '[test][WeakOrMap] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [4608 +/- 39, 4383 +/- 39, 4536 +/- 67, 4365 +/- 431, 4779 +/- 348, 4932 +/- 39,
    // 18531 +/- 102, 23760 +/- 902]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0]
    // gc.allocatedInOldGenerationBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0,
    // 15200 +/- 0]
  })
})
