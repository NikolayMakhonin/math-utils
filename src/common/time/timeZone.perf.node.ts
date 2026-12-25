import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { convertTimeZone } from './timeZone'

describe('convertTimeZone perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  const DATES_COUNT = 16

  function createRepeatedCall(
    timeZoneFrom: null | string,
    timeZoneTo: null | string,
  ) {
    // The dates lie in different months, days, and hours
    const dates = Array.from(
      { length: DATES_COUNT },
      (_, i) => new Date(Date.UTC(2024, i % 12, i + 1, i, 30, 15, 250)),
    )
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = convertTimeZone
    return () => {
      let sum = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        const date = dates[i % DATES_COUNT]
        sum += target(date, timeZoneFrom, timeZoneTo).getTime()
      }
      return sum
    }
  }

  it('from UTC, from the local time zone, and from a named one', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall('UTC', 'UTC'),
        createRepeatedCall('UTC', null),
        createRepeatedCall('UTC', 'Asia/Tokyo'),
        createRepeatedCall(null, 'Asia/Tokyo'),
        createRepeatedCall('Europe/Berlin', 'UTC'),
        createRepeatedCall('Europe/Berlin', 'Asia/Tokyo'),
      ],
    })
    console.log(
      '[test][convertTimeZone] measured every kind of time zone' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [22997 +/- 595, 50222 +/- 3505, 1297274 +/- 5870, 1361750 +/- 3086, 2632948 +/- 17181,
    // 3894858 +/- 1624]
    // gc.allocatedBytes.absoluteDiff: [12816 +/- 0, 12816 +/- 0, 81024 +/- 0, 81024 +/- 0, 149232 +/- 0, 217440 +/- 0]
  })
})
