import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { formatDate } from './formatDate'

describe('formatDate perf', () => {
  // A call lasts some steps of the counter, so each measured function makes many calls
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
        // The read of a character joins the parts of the text, as every use of it does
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
    // Best cycles.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [148134 +/- 9279, 121821 +/- 7374, 1431826 +/- 5810, 148908 +/- 7098]
    // Best gc.allocatedBytes.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [50936 +/- 0, 51968 +/- 0, 118952 +/- 0, 50936 +/- 0]
  })
})
