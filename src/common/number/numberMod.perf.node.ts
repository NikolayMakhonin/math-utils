import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { numberMod } from './numberMod'

describe('numberMod perf', () => {
  // Each call gets another value, as callers wrap different values
  const VALUES_COUNT = 16
  const MOD = 7
  const INTEGERS_NON_NEGATIVE: number[] = []
  const INTEGERS_NEGATIVE: number[] = []
  const FRACTIONS_NON_NEGATIVE: number[] = []
  const FRACTIONS_NEGATIVE: number[] = []
  for (let i = 0; i < VALUES_COUNT; i++) {
    INTEGERS_NON_NEGATIVE.push(i * 3)
    INTEGERS_NEGATIVE.push(-1 - i * 3)
    FRACTIONS_NON_NEGATIVE.push(i * 3 + 0.25)
    FRACTIONS_NEGATIVE.push(-0.25 - i * 3)
  }
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  function createRepeatedCall(values: number[]) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = numberMod
    return () => {
      let sum = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        sum += target(values[i % VALUES_COUNT], MOD)
      }
      return sum
    }
  }

  it('numberMod on integers and fractions, not negative and negative', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(INTEGERS_NON_NEGATIVE),
        createRepeatedCall(INTEGERS_NEGATIVE),
        createRepeatedCall(FRACTIONS_NON_NEGATIVE),
        createRepeatedCall(FRACTIONS_NEGATIVE),
      ],
    })
    console.log(
      '[test][numberMod] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [3024 +/- 0, 3105 +/- 0, 3033 +/- 39, 3132 +/- 0]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0]
  })
})
