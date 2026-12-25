import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { formatDate } from './formatDate'

describe('formatDate perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  const DATES_COUNT = 16

  function createRepeatedCall(
    timeZone: null | string,
    dateTimeSeparator: null | string,
    timeSeparator: null | string,
  ) {
    // The dates lie in different months, days, and hours
    const dates = Array.from(
      { length: DATES_COUNT },
      (_, i) => new Date(Date.UTC(2024, i % 12, i + 1, i, 30, i * 3, 250)),
    )
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = formatDate
    return () => {
      let sum = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        const date = dates[i % DATES_COUNT]
        const text = target(date, timeZone, dateTimeSeparator, timeSeparator)
        // V8 keeps the text as separate parts until code needs its characters. Reading one makes V8 join them, as every
        // use of the text does
        sum += text.charCodeAt(text.length - 1)
      }
      return sum
    }
  }

  it('the local time zone, UTC, a named time zone, and other separators', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(null, null, null),
        createRepeatedCall('UTC', null, null),
        createRepeatedCall('Asia/Tokyo', null, null),
        createRepeatedCall(null, '_', '-'),
      ],
    })
    console.log(
      '[test][formatDate] measured every kind of time zone' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [148134 +/- 9279, 121821 +/- 7374, 1431826 +/- 5810, 148908 +/- 7098]
    // gc.allocatedBytes.absoluteDiff: [50936 +/- 0, 51968 +/- 0, 118952 +/- 0, 50936 +/- 0]
  })
})
