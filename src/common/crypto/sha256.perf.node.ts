import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { sha256 } from './sha256'
import { sha256Node } from './-test/sha256Node'

describe('sha256 perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 20
  // Each measured function hashes this many different contents, as the callers hash different data
  const CONTENTS_COUNT = 16
  // The test looks up every result in this set, so that the engine cannot skip the work of making the result
  const RESULTS = new Set<string>()

  type Content = string | Uint8Array

  function createContents(createContent: (index: number) => Content) {
    const contents = Array.from({ length: CONTENTS_COUNT }, (_, i) =>
      createContent(i),
    )
    contents.forEach(o => RESULTS.add(sha256(o)))
    return contents
  }

  // The texts consist of firstLetter and the 25 letters after it
  function createTexts(length: number, firstLetter: string) {
    const firstCode = firstLetter.charCodeAt(0)
    return createContents(index => {
      const codes = Array.from(
        { length },
        (_, i) => firstCode + ((i * 7 + index) % 26),
      )
      return String.fromCharCode(...codes)
    })
  }

  function createArrays(length: number) {
    return createContents(index =>
      Uint8Array.from({ length }, (_, i) => i * 37 + index),
    )
  }

  // The lengths stand for the JSON text of a small object and of a larger one, which getHashKey hashes
  const TEXTS_SHORT = createTexts(30, 'a')
  const TEXTS_LONG = createTexts(300, 'a')
  // Each of these letters takes 2 bytes in UTF-8
  const TEXTS_CYRILLIC = createTexts(300, 'б')
  // Texts so long that each call gives the text a buffer of its own
  const TEXTS_LARGE = createTexts(30_000, 'a')
  const ARRAYS_SHORT = createArrays(10)
  const ARRAYS_LONG = createArrays(1000)

  function createRepeatedCall(
    contents: Content[],
    target: (content: Content) => string,
  ) {
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        if (RESULTS.has(target(contents[i % CONTENTS_COUNT]))) {
          count++
        }
      }
      return count
    }
  }

  it('sha256 on texts and arrays of bytes, and the module crypto of Node.js on three of them', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(TEXTS_SHORT, sha256),
        createRepeatedCall(TEXTS_LONG, sha256),
        createRepeatedCall(TEXTS_CYRILLIC, sha256),
        createRepeatedCall(TEXTS_LARGE, sha256),
        createRepeatedCall(ARRAYS_SHORT, sha256),
        createRepeatedCall(ARRAYS_LONG, sha256),
        createRepeatedCall(TEXTS_SHORT, sha256Node),
        createRepeatedCall(TEXTS_LONG, sha256Node),
        createRepeatedCall(ARRAYS_LONG, sha256Node),
      ],
    })
    console.log(
      '[test][sha256] measured texts of 30, 300, 300 Cyrillic, and 30000 chars, arrays of 10 and 1000 bytes' +
        ', and the module crypto on texts of 30 and 300 chars and arrays of 1000 bytes' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [54944 +/- 1098, 131453 +/- 518, 242027 +/- 1238, 9499438 +/- 493041, 47573 +/- 729,
    // 331037 +/- 4350, 63477 +/- 1395, 65547 +/- 1860, 82242 +/- 2988]
    // gc.allocatedBytes.absoluteDiff: [11520 +/- 0, 11520 +/- 0, 11520 +/- 0, 15200 +/- 0, 11520 +/- 0, 11520 +/- 0,
    // 4480 +/- 0, 4480 +/- 0, 4480 +/- 0]
  })
})
