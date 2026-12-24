import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { truncateString, type TruncateStringOptions } from './truncateString'

describe('truncateString perf', () => {
  // A call lasts a few steps of the counter, so each measured function makes many calls
  const CALLS_COUNT = 100
  // Each call gets another text, as callers cut different texts
  const TEXTS_COUNT = 16
  const MAX_LENGTH = 20

  // The texts come out of JSON.parse, as texts of data do, because V8 interns a literal
  function createTexts(length: number): string[] {
    return Array.from(
      { length: TEXTS_COUNT },
      (_, i) =>
        JSON.parse(
          JSON.stringify(String.fromCharCode(97 + i).repeat(length)),
        ) as string,
    )
  }

  const TEXTS_SHORT = createTexts(10)
  const TEXTS_LONG = createTexts(100)
  const NULLS = Array.from({ length: TEXTS_COUNT }, () => null)

  function createRepeatedCall(
    texts: (string | null)[],
    options: null | TruncateStringOptions,
  ) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = truncateString
    return () => {
      let sum = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        sum += target(texts[i % TEXTS_COUNT], MAX_LENGTH, options)?.length ?? 0
      }
      return sum
    }
  }

  it('truncateString on texts within the limit, longer texts, and null', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(TEXTS_SHORT, null),
        createRepeatedCall(TEXTS_LONG, null),
        createRepeatedCall(TEXTS_LONG, {
          appendEllipsis: true,
          appendTruncatedLength: true,
        }),
        createRepeatedCall(TEXTS_LONG, { fromStart: true }),
        createRepeatedCall(NULLS, null),
      ],
    })
    console.log(
      '[test][truncateString] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // Best cycles.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [1485 +/- 0, 4686 +/- 55, 11355 +/- 254, 5064 +/- 55, 1107 +/- 0]
    // Best gc.allocatedBytes.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [0 +/- 0, 3200 +/- 0, 14400 +/- 0, 3200 +/- 0, 0 +/- 0]
  })
})
