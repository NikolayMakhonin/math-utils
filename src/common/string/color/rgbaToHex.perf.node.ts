import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { hexToRgba, rgbaToHex } from './rgbaToHex'

describe('rgbaToHex perf', () => {
  const CALLS_COUNT = 100
  // Each call gets another text, as callers pass different values
  const TEXTS_COUNT = 16

  // The texts come out of JSON.parse, as texts of data do, because V8 interns a literal
  function createTexts(createText: (index: number) => string): string[] {
    return Array.from(
      { length: TEXTS_COUNT },
      (_, i) => JSON.parse(JSON.stringify(createText(i))) as string,
    )
  }

  const PLAIN = createTexts(i => `${i}px solid red`)
  // The search for a color goes through the whole text
  const PLAIN_LONG = createTexts(i =>
    `--name-${i}: calc(${i}px + 1rem);\n`.repeat(100),
  )
  const RGBA = createTexts(i => `rgba(${i}, 10, 20, 0.5)`)
  const HEX = createTexts(i => `#ff00${(i + 16).toString(16)}`)
  const HEX_ALPHA = createTexts(i => `#ff00${(i + 16).toString(16)}/50`)

  // A lookup of the result joins its parts into one text, as writing it into a stylesheet does
  const RESULTS = new Set(['#ff0000/50', 'rgba(255, 0, 0, 0.5)'])

  // A helper of its own for each function, because the closures of one function literal share their feedback in V8,
  // so a call site that saw both functions would make real calls, while a caller calls one of them directly
  function createRepeatedRgbaToHex(texts: string[]) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = rgbaToHex
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        if (RESULTS.has(target(texts[i % TEXTS_COUNT]))) {
          count++
        }
      }
      return count
    }
  }

  function createRepeatedHexToRgba(texts: string[]) {
    const target = hexToRgba
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        if (RESULTS.has(target(texts[i % TEXTS_COUNT]))) {
          count++
        }
      }
      return count
    }
  }

  it('both functions on texts without a color and on colors', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedRgbaToHex(PLAIN),
        createRepeatedRgbaToHex(PLAIN_LONG),
        createRepeatedRgbaToHex(RGBA),
        createRepeatedHexToRgba(PLAIN),
        createRepeatedHexToRgba(PLAIN_LONG),
        createRepeatedHexToRgba(HEX),
        createRepeatedHexToRgba(HEX_ALPHA),
      ],
    })
    console.log(
      '[test][rgbaToHex] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // Best cycles.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [28089 +/- 911, 160389 +/- 1423, 221472 +/- 3490, 27981 +/- 795, 473724 +/- 717, 97212 +/- 2494, 284130 +/- 3277]
    // Best gc.allocatedBytes.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [0 +/- 0, 0 +/- 0, 48800 +/- 0, 0 +/- 0, 0 +/- 0, 25600 +/- 0, 59200 +/- 0]
  })
})
