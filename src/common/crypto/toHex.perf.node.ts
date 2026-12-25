import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { toHex } from './toHex'

describe('toHex perf', () => {
  // Each call gets other bytes, as callers convert different data
  const VIEWS_COUNT = 16

  function createViews(length: number) {
    const views: Uint8Array[] = []
    for (let i = 0; i < VIEWS_COUNT; i++) {
      const bytes = new Uint8Array(length)
      for (let j = 0; j < length; j++) {
        bytes[j] = (i * 32 + j) % 256
      }
      views.push(bytes)
    }
    return views
  }

  // Arrays of 32 bytes, the length of a hash of sha256
  const VIEWS_HASH = createViews(32)
  // Long arrays, the worst case of other callers
  const VIEWS_LONG = createViews(1024)
  // The test looks up every result in this set, so that the engine cannot skip the work of making the result
  const RESULTS = new Set([...VIEWS_HASH, ...VIEWS_LONG].map(o => toHex(o)))
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  function createRepeatedCall(views: Uint8Array[]) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = toHex
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        if (RESULTS.has(target(views[i % VIEWS_COUNT]))) {
          count++
        }
      }
      return count
    }
  }

  it('toHex on hashes of 32 bytes and on inputs of 1024 bytes', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(VIEWS_HASH),
        createRepeatedCall(VIEWS_LONG),
      ],
    })
    console.log(
      '[test][toHex] measured the one path that this platform takes' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // Node v22.22.2 has no Uint8Array.toHex, so these numbers are of the code for the platforms without it.
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [85402 +/- 1997, 1487592 +/- 9472]
    // gc.allocatedBytes.absoluteDiff: [34400 +/- 0, 224800 +/- 0]
  })
})
