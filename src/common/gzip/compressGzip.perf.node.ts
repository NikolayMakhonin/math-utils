import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { compressGzip, type CompressLevel } from './compressGzip'
import { createJsonBytes } from './-test/createJsonBytes'

describe('compressGzip perf', () => {
  // Each measured call compresses this many different inputs, as the callers compress different values
  const INPUTS_COUNT = 16

  function createRepeatedCall(minLength: number, level: CompressLevel) {
    const inputs: Uint8Array[] = []
    for (let i = 0; i < INPUTS_COUNT; i++) {
      inputs.push(createJsonBytes(i, minLength))
    }
    const options = { level }
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = compressGzip
    return () => {
      let length = 0
      for (let i = 0; i < INPUTS_COUNT; i++) {
        length += target(inputs[i], options).length
      }
      return length
    }
  }

  it('compressGzip on JSON texts of about 100 bytes at level 6 and of about 10000 bytes at the levels 0, 1, 6, and 9', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(100, 6),
        createRepeatedCall(10000, 0),
        createRepeatedCall(10000, 1),
        createRepeatedCall(10000, 6),
        createRepeatedCall(10000, 9),
      ],
    })
    console.log(
      '[test][compressGzip] measured every level of the comment and a small value' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [1608213 +/- 88073, 1938101 +/- 61521, 10061400 +/- 276543, 12988836 +/- 789271,
    // 12943809 +/- 566674]
    // gc.allocatedBytes.absoluteDiff: [218224 +/- 0, 14976 +/- 0, 335472 +/- 0, 332936 +/- 0, 332936 +/- 0]
  })
})
