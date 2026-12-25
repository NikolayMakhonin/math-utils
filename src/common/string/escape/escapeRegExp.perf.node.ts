import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { escapeRegExp } from './escapeRegExp'

describe('escapeRegExp perf', () => {
  // Each call gets another text, as callers escape different texts
  const TEXTS_COUNT = 16
  const TEXTS_PLAIN: (string | null)[] = []
  const TEXTS_SPECIAL: (string | null)[] = []
  const TEXTS_NULL: (string | null)[] = []
  for (let i = 0; i < TEXTS_COUNT; i++) {
    TEXTS_PLAIN.push(`report_${i}_final`)
    TEXTS_SPECIAL.push(`report (${i}).final.txt`)
    TEXTS_NULL.push(null)
  }
  // The test looks up every result in this set, so that the engine cannot skip the work of making the result
  const RESULTS = new Set(
    [...TEXTS_PLAIN, ...TEXTS_SPECIAL].map(o => escapeRegExp(o)),
  )
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  function createRepeatedCall(texts: (string | null)[]) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = escapeRegExp
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        const result = target(texts[i % TEXTS_COUNT])
        if (result != null && RESULTS.has(result)) {
          count++
        }
      }
      return count
    }
  }

  it('escapeRegExp on texts without special characters, texts with them, and null', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(TEXTS_PLAIN),
        createRepeatedCall(TEXTS_SPECIAL),
        createRepeatedCall(TEXTS_NULL),
      ],
    })
    console.log(
      '[test][escapeRegExp] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [52119 +/- 410, 144471 +/- 3745, 1026 +/- 0]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 16288 +/- 0, 0 +/- 0]
  })
})
