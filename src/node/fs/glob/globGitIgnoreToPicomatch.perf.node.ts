import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { globGitIgnoreToPicomatch } from './globGitIgnoreToPicomatch'

describe('globGitIgnoreToPicomatch perf', () => {
  // Each call gets another pattern, as the lines of a .gitignore file differ
  const PATTERNS_COUNT = 16

  function createPatterns(getPattern: (index: number) => string) {
    return Array.from({ length: PATTERNS_COUNT }, (_, index) =>
      getPattern(index),
    )
  }

  const PATTERNS_LEADING_SLASH = createPatterns(index => `/build${index}`)
  const PATTERNS_MIDDLE_SLASH = createPatterns(index => `doc${index}/frotz`)
  const PATTERNS_NO_SLASH = createPatterns(index => `*.log${index}`)
  const PATTERNS_TRAILING_SLASH = createPatterns(index => `cache${index}/`)
  const PATTERNS_NEGATED = createPatterns(index => `!keep${index}.log`)
  const PATTERNS_ANCHORED_BANG = createPatterns(index => `/!keep${index}`)
  const PATTERNS_ESCAPED = createPatterns(index => `\\#*${index}\\#`)
  const PATTERNS_PARENTHESES = createPatterns(index => `report (${index}).pdf`)
  // The test looks up every result in this set, so that the engine cannot skip the work of making the result
  const RESULTS = new Set(
    [
      ...PATTERNS_LEADING_SLASH,
      ...PATTERNS_MIDDLE_SLASH,
      ...PATTERNS_NO_SLASH,
      ...PATTERNS_TRAILING_SLASH,
      ...PATTERNS_NEGATED,
      ...PATTERNS_ANCHORED_BANG,
      ...PATTERNS_ESCAPED,
      ...PATTERNS_PARENTHESES,
    ].map(o => globGitIgnoreToPicomatch(o)),
  )
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  function createRepeatedCall(patterns: string[]) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = globGitIgnoreToPicomatch
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        if (RESULTS.has(target(patterns[i % PATTERNS_COUNT]))) {
          count++
        }
      }
      return count
    }
  }

  it('patterns with a leading slash, a slash in the middle, no slash, a trailing slash, a negation, a ! after the leading slash, escapes, and parentheses', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(PATTERNS_LEADING_SLASH),
        createRepeatedCall(PATTERNS_MIDDLE_SLASH),
        createRepeatedCall(PATTERNS_NO_SLASH),
        createRepeatedCall(PATTERNS_TRAILING_SLASH),
        createRepeatedCall(PATTERNS_NEGATED),
        createRepeatedCall(PATTERNS_ANCHORED_BANG),
        createRepeatedCall(PATTERNS_ESCAPED),
        createRepeatedCall(PATTERNS_PARENTHESES),
      ],
    })
    console.log(
      '[test][globGitIgnoreToPicomatch] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [82443 +/- 9056, 58417 +/- 3358, 91468 +/- 3073, 93160 +/- 3976, 193256 +/- 6565,
    // 185996 +/- 5865, 218911 +/- 7159, 257890 +/- 8564]
    // gc.allocatedBytes.absoluteDiff: [8000 +/- 0, 5600 +/- 0, 8800 +/- 0, 8800 +/- 0, 19552 +/- 0, 27200 +/- 0,
    // 26400 +/- 0, 40800 +/- 0]
  })
})
