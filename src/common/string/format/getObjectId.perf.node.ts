import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { getObjectId } from './getObjectId'

describe('getObjectId perf', () => {
  // Each call gets another object, as callers ask for the ids of different objects
  const OBJECTS_COUNT = 16
  const OBJECTS_WITH_ID: object[] = []
  for (let i = 0; i < OBJECTS_COUNT; i++) {
    const obj = { index: i }
    getObjectId(obj)
    OBJECTS_WITH_ID.push(obj)
  }
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  it('getObjectId on objects that have an id, and on new objects, created in the measured loop', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
          const target = getObjectId
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += target(OBJECTS_WITH_ID[i % OBJECTS_COUNT])
          }
          return sum
        },
        () => {
          const target = getObjectId
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += target({ index: i })
          }
          return sum
        },
      ],
    })
    console.log(
      '[test][getObjectId] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [1917 +/- 0, 10612 +/- 3340]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 3200 +/- 0]
    // The 3200 bytes are the new objects that the second function creates for its calls
  })
})
