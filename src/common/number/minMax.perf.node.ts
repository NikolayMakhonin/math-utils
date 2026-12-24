import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { max, min, minMax } from './minMax'

type NumberOrNull = number | null

describe('minMax perf', () => {
  // Each call gets another number, as callers pass different numbers
  const INTEGERS: number[] = []
  const FRACTIONS: number[] = []
  const NULLS: null[] = []
  for (let i = 0; i < 100; i++) {
    INTEGERS.push(i)
    FRACTIONS.push(i / 7)
    NULLS.push(null)
  }

  // A helper of its own for each function, because the closures of one function literal share their feedback in V8,
  // so a call site that saw all functions would make real calls, while a caller calls one of them directly
  function createRepeatedMin(values: number[], b: NumberOrNull) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = min
    return () => {
      let sum = 0
      for (let i = 0; i < values.length; i++) {
        sum += target(values[i], b)
      }
      return sum
    }
  }

  function createRepeatedMax(values: number[], b: NumberOrNull) {
    const target = max
    return () => {
      let sum = 0
      for (let i = 0; i < values.length; i++) {
        sum += target(values[i], b)
      }
      return sum
    }
  }

  function createRepeatedMinMax(
    values: NumberOrNull[],
    _min: number,
    _max: NumberOrNull,
  ) {
    const target = minMax
    return () => {
      let sum = 0
      for (let i = 0; i < values.length; i++) {
        sum += target(values[i], _min, _max)
      }
      return sum
    }
  }

  it('min, max, and minMax on integers, fractions, and missing numbers', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedMin(INTEGERS, 50),
        createRepeatedMin(FRACTIONS, 7.5),
        createRepeatedMin(INTEGERS, null),
        createRepeatedMax(INTEGERS, 50),
        createRepeatedMax(FRACTIONS, 7.5),
        createRepeatedMax(INTEGERS, null),
        // Numbers below, inside, and above the range
        createRepeatedMinMax(INTEGERS, 10, 90),
        createRepeatedMinMax(FRACTIONS, 1.5, 12.5),
        createRepeatedMinMax(INTEGERS, 10, null),
        createRepeatedMinMax(NULLS, 10, 90),
      ],
    })
    console.log(
      '[test][minMax] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // Best cycles.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [1485 +/- 67, 1775 +/- 213, 999 +/- 116, 1467 +/- 39, 1776 +/- 212, 999 +/- 116,
    //   1863 +/- 0, 2062 +/- 31, 1917 +/- 0, 1269 +/- 0]
    // Best gc.allocatedBytes.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [0 +/- 0, 1488 +/- 0, 0 +/- 0, 0 +/- 0, 1504 +/- 0, 0 +/- 0, 0 +/- 0, 1440 +/- 0, 0 +/- 0, 0 +/- 0]
  })
})
