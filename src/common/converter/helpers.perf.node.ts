import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import type { ConvertTo, ConvertWithDefaultTo } from './types'
import { toConverter, toConvertTo, toConvertWithDefaultTo } from './helpers'

describe('converter helpers perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 1000

  // An app joins several conversions by the same helpers, so this test does it too. With a single conversion, V8 runs the
  // helpers faster than in such an app
  const CONVERTS: ConvertWithDefaultTo<number, number>[] = [
    (value, convertDefault) => convertDefault(value) + 1,
    (value, convertDefault) => convertDefault(value) + 2,
    (value, convertDefault) => convertDefault(value) + 3,
    (value, convertDefault) => convertDefault(value) + 4,
  ]
  const CONVERTS_DEFAULT: ConvertTo<number, number>[] = [
    value => value * 2,
    value => value * 3,
    value => value * 4,
    value => value * 5,
  ]

  it('conversions with one default, converters with one default, and conversions with a chain of two defaults', () => {
    const count = CONVERTS.length
    const converts = CONVERTS.map((convert, i) =>
      toConvertTo(convert, CONVERTS_DEFAULT[i]),
    )
    const converters = CONVERTS.map((convert, i) =>
      toConverter(
        { to: convert, from: convert },
        { to: CONVERTS_DEFAULT[i], from: CONVERTS_DEFAULT[i] },
      ),
    )
    const convertsChain = CONVERTS.map((convert, i) =>
      toConvertWithDefaultTo(convert, CONVERTS[count - 1 - i]),
    )
    // The test adds up the results, so that the engine cannot skip the work of a call
    let output = 0
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output += converts[i % count](i)
          }
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output += converters[i % count].to(i)
          }
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            output += convertsChain[i % count](i, CONVERTS_DEFAULT[0])
          }
        },
      ],
    })
    console.log(
      '[test][toConverter] measured conversions with one default, converters with one default, and conversions with a chain of two defaults' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [43256 +/- 526, 48278 +/- 1160, 75774 +/- 5703]
    // gc.allocatedBytes.absoluteDiff: [16000 +/- 0, 16000 +/- 0, 112000 +/- 0]
  })
})
