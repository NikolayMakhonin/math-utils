import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { getEnumValues } from './getEnumValues'

describe('getEnumValues perf', () => {
  // Each call gets another enum, as callers pass the enums of their own types
  const ENUMS_COUNT = 16
  const MEMBERS_COUNT = 8
  // The objects that TypeScript emits for numeric enums, where each member also maps its value back to its name
  const NUMERIC_ENUMS = Array.from({ length: ENUMS_COUNT }, (_, i) => {
    const enumObject: Record<string, unknown> = {}
    for (let j = 0; j < MEMBERS_COUNT; j++) {
      const name = `Member${i}x${j}`
      enumObject[name] = j
      enumObject[j] = name
    }
    return enumObject
  })
  const STRING_ENUMS = Array.from({ length: ENUMS_COUNT }, (_, i) => {
    const enumObject: Record<string, unknown> = {}
    for (let j = 0; j < MEMBERS_COUNT; j++) {
      enumObject[`Member${i}x${j}`] = `value${i}x${j}`
    }
    return enumObject
  })
  // A constant options object, as code on a hot path passes it, with a filter that keeps half of the values
  const OPTIONS_FILTER = {
    filter: (value: unknown) => typeof value === 'number' && value % 2 === 0,
  }
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  it('getEnumValues on numeric enums, string enums, and numeric enums with a filter', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = getEnumValues
    // The test puts the list of each call here, so that the engine cannot skip the work of a call
    let output: unknown = null
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = target(NUMERIC_ENUMS[i % ENUMS_COUNT])
          }
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = target(STRING_ENUMS[i % ENUMS_COUNT])
          }
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output = target(NUMERIC_ENUMS[i % ENUMS_COUNT], OPTIONS_FILTER)
          }
        },
      ],
    })
    console.log(
      '[test][getEnumValues] measured numeric enums, string enums, and numeric enums with a filter' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [139281 +/- 6204, 58352 +/- 4778, 148434 +/- 7634]
    // gc.allocatedBytes.absoluteDiff: [43200 +/- 0, 29600 +/- 0, 43200 +/- 0]
  })
})
