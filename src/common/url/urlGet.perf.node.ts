import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import {
  urlGetBoolean,
  urlGetInt,
  urlGetParams,
  urlGetString,
  type UrlGetOptions,
} from './urlGet'

describe('urlGet perf', () => {
  // A call lasts a few steps of the counter, so each measured function makes many calls
  const CALLS_COUNT = 100
  const URL_TEXT =
    'https://example.test/path/?some-name=x&flag=yes&count=12&rate=0.5&lang=en&theme=dark'
  const LOOSE_NAMES: UrlGetOptions = { looseNames: true }

  it('a text of a URL, parsed params, looseNames, an integer, a boolean', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const getString = urlGetString
    const getInt = urlGetInt
    const getBoolean = urlGetBoolean
    const params = urlGetParams(URL_TEXT)
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          let count = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            if (getString('flag', URL_TEXT) === 'yes') {
              count++
            }
          }
          return count
        },
        () => {
          let count = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            if (getString('flag', params) === 'yes') {
              count++
            }
          }
          return count
        },
        () => {
          let count = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            if (getString('someName', params, LOOSE_NAMES) === 'x') {
              count++
            }
          }
          return count
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += getInt('count', params) ?? 0
          }
          return sum
        },
        () => {
          let count = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            if (getBoolean('flag', params)) {
              count++
            }
          }
          return count
        },
      ],
    })
    console.log(
      '[test][urlGet] measured every case' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // Best cycles.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [284384 +/- 2416, 12450 +/- 410, 141694 +/- 5355, 13440 +/- 431, 15894 +/- 507]
    // Best gc.allocatedBytes.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [107200 +/- 0, 18400 +/- 0, 92000 +/- 0, 18400 +/- 0, 20800 +/- 0]
  })
})
