import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { floatAsInt, intAsFloat } from './floatAsInt'

describe('floatAsInt perf', () => {
  // Each call gets another number, as callers pass different numbers
  const INTEGERS: number[] = []
  const PRICES: number[] = []
  const QUOTIENTS: number[] = []
  for (let i = 0; i < 100; i++) {
    INTEGERS.push(i * 37)
    PRICES.push((i * 37) / 100)
    QUOTIENTS.push(i / 7)
  }

  // Each function has a helper of its own. In a common helper, V8 would see several functions at the same call, so it
  // could not inline them. In real code, it can, because a call there calls one function
  function createRepeatedFloatAsInt(values: number[]) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = floatAsInt
    return () => {
      let sum = 0
      for (let i = 0; i < values.length; i++) {
        sum += target(values[i], 2)
      }
      return sum
    }
  }

  function createRepeatedIntAsFloat(values: number[]) {
    const target = intAsFloat
    return () => {
      let sum = 0
      for (let i = 0; i < values.length; i++) {
        sum += target(values[i], 2)
      }
      return sum
    }
  }

  it('floatAsInt on prices and on numbers with more decimals, and intAsFloat', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedFloatAsInt(PRICES),
        createRepeatedFloatAsInt(QUOTIENTS),
        createRepeatedIntAsFloat(INTEGERS),
      ],
    })
    console.log(
      '[test][floatAsInt] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [891 +/- 0, 1035 +/- 39, 892 +/- 1]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 16 +/- 0]
  })
})
