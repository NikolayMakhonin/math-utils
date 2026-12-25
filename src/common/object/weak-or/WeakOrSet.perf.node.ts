import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { WeakOrSet } from './WeakOrSet'

describe('WeakOrSet perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  function createRepeatedHas(value: unknown) {
    const set = new WeakOrSet<unknown>()
    set.add(value)
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        if (set.has(value)) {
          count++
        }
      }
      return count
    }
  }

  function createRepeatedAdd(value: unknown) {
    const set = new WeakOrSet<unknown>()
    return () => {
      for (let i = 0; i < CALLS_COUNT; i++) {
        set.add(value)
      }
    }
  }

  // Each call of delete follows a call of add, because without it, only the first one would find something to delete
  function createRepeatedAddDelete(value: unknown) {
    const set = new WeakOrSet<unknown>()
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        set.add(value)
        if (set.delete(value)) {
          count++
        }
      }
      return count
    }
  }

  it('has, add, and delete with an object value and a string value', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedHas({}),
        createRepeatedHas('value'),
        createRepeatedAdd({}),
        createRepeatedAdd('value'),
        createRepeatedAddDelete({}),
        createRepeatedAddDelete('value'),
      ],
    })
    console.log(
      '[test][WeakOrSet] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [4509 +/- 0, 4212 +/- 0, 4824 +/- 77, 4563 +/- 0, 19971 +/- 140, 22896 +/- 938]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0]
    // gc.allocatedInOldGenerationBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 12000 +/- 0]
  })
})
