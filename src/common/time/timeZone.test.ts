import { describe, expect, it } from 'vitest'
import { convertTimeZone } from './timeZone'

type TimeZone = null | undefined | string

describe('convertTimeZone', () => {
  function test(
    date: string,
    timeZoneFrom: TimeZone,
    timeZoneTo: TimeZone,
    expected: string,
  ) {
    expect(convertTimeZone(new Date(date), timeZoneFrom, timeZoneTo)).toEqual(
      new Date(expected),
    )
  }

  const BERLIN = 'Europe/Berlin'
  const NEW_YORK = 'America/New_York'
  const TOKYO = 'Asia/Tokyo'

  it('is right also if the clocks of timeZoneFrom change between date and the result', () => {
    // The clocks of Berlin go from 02:00 to 03:00 at 01:00 UTC. Tokyo shows 03:00, as Berlin does at 01:00 UTC
    test('2024-03-30T18:00:00Z', BERLIN, TOKYO, '2024-03-31T01:00:00Z')
    // New York shows 01:00, as Berlin does at 00:00 UTC
    test('2024-03-31T05:00:00Z', BERLIN, NEW_YORK, '2024-03-31T00:00:00Z')
    // The clocks of Berlin go from 03:00 to 02:00 at 01:00 UTC. Tokyo shows 03:30, as Berlin does at 02:30 UTC
    test('2024-10-26T18:30:00Z', BERLIN, TOKYO, '2024-10-27T02:30:00Z')
    // The clocks of New York go from 02:00 to 03:00 at 07:00 UTC and show 03:30 at 07:30 UTC
    test('2024-03-10T03:30:00Z', NEW_YORK, 'UTC', '2024-03-10T07:30:00Z')
  })

  it('a time that the clocks of timeZoneFrom skip comes out earlier or later by as much as they skip', () => {
    // Berlin skips 02:30. Tokyo shows it before the clocks of Berlin change, New York after that
    test('2024-03-30T17:30:00Z', BERLIN, TOKYO, '2024-03-31T00:30:00Z')
    test('2024-03-31T06:30:00Z', BERLIN, NEW_YORK, '2024-03-31T01:30:00Z')
  })

  it('the same time zone gives the same date, also at a time that its clocks show twice', () => {
    // Berlin shows 02:30 at both dates
    test('2024-10-27T00:30:00Z', BERLIN, BERLIN, '2024-10-27T00:30:00Z')
    test('2024-10-27T01:30:00Z', BERLIN, BERLIN, '2024-10-27T01:30:00Z')
  })

  it('is right also for a time zone whose offset from UTC has seconds', () => {
    // The clocks of Monrovia were 44 minutes and 30 seconds behind UTC until 1972
    const monrovia = 'Africa/Monrovia'
    test('1970-01-01T00:00:00Z', 'UTC', monrovia, '1969-12-31T23:15:30Z')
    test('1970-01-01T00:00:00Z', monrovia, 'UTC', '1970-01-01T00:44:30Z')
  })

  it('base', () => {
    const date = '2020-01-01T00:00:00Z'
    test(date, 'UTC', 'UTC', date)
    test(date, 'UTC', 'Europe/Kiev', '2020-01-01T02:00:00Z')
    test(date, 'Europe/Kiev', 'UTC', '2019-12-31T22:00:00Z')
    test(date, 'Europe/Kiev', 'America/Los_Angeles', '2019-12-31T14:00:00Z')
    test(date, 'America/Los_Angeles', 'Europe/Kiev', '2020-01-01T10:00:00Z')
    test(date, null, null, date)
    test(date, undefined, undefined, date)
  })

  it('the clocks of timeZoneFrom show at the result what those of timeZoneTo show at date', () => {
    // The changes of the clocks in 2024, by an hour and in Lord Howe by half an hour
    const changesByTimeZone: Record<string, string[]> = {
      'America/New_York': ['2024-03-10T07:00:00Z', '2024-11-03T06:00:00Z'],
      'Europe/Berlin': ['2024-03-31T01:00:00Z', '2024-10-27T01:00:00Z'],
      'Pacific/Auckland': ['2024-04-06T14:00:00Z', '2024-09-28T14:00:00Z'],
      'Australia/Lord_Howe': ['2024-04-06T15:00:00Z', '2024-10-05T15:30:00Z'],
    }
    const timeZones = [
      ...Object.keys(changesByTimeZone),
      'UTC',
      'Asia/Kolkata',
      'Pacific/Pago_Pago',
    ]

    function getClock(timeZone: string) {
      const format = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
      })
      return (date: Date) => format.format(date)
    }

    // Gives a date for every half an hour, from `hours` hours before the change to `hours` hours after it
    function getDates(change: string, hours: number) {
      return Array.from(
        { length: hours * 4 + 1 },
        (_, i) => new Date(Date.parse(change) + (i / 2 - hours) * 3600000),
      )
    }

    let skippedCount = 0
    function testPair(
      change: string,
      timeZoneFrom: string,
      timeZoneTo: string,
    ) {
      const clockFrom = getClock(timeZoneFrom)
      const clockTo = getClock(timeZoneTo)
      // A result lies at most 24 hours away from its date
      const shownTimes = new Set(getDates(change, 60).map(clockFrom))
      for (const date of getDates(change, 30)) {
        const shownTime = clockTo(date)
        if (shownTimes.has(shownTime)) {
          const result = convertTimeZone(date, timeZoneFrom, timeZoneTo)
          expect(clockFrom(result)).toBe(shownTime)
        } else {
          skippedCount++
        }
      }
    }

    for (const [timeZone, changes] of Object.entries(changesByTimeZone)) {
      for (const change of changes) {
        for (const timeZoneOther of timeZones) {
          testPair(change, timeZone, timeZoneOther)
          testPair(change, timeZoneOther, timeZone)
        }
      }
    }
    // New York, Berlin, and Auckland skip 02:00 and 02:30 on one day, Lord Howe skips 02:00. Each of the 6 other time
    // zones shows these 7 times
    expect(skippedCount).toBe(7 * 6)
  })

  it('keeps the milliseconds', () => {
    const date = new Date('2020-01-01T00:00:00.600Z')
    const timeZones = [null, 'UTC', 'Europe/Kiev', 'Asia/Kolkata']
    for (const timeZoneFrom of timeZones) {
      for (const timeZoneTo of timeZones) {
        const result = convertTimeZone(date, timeZoneFrom, timeZoneTo)
        expect(result.getUTCMilliseconds()).toBe(600)
      }
    }
  })

  it('is right also if the clocks of timeZoneTo change near date', () => {
    // The clocks of New York go from 02:00 to 03:00 at 07:00 UTC
    test('2024-03-10T06:30:00Z', 'UTC', NEW_YORK, '2024-03-10T01:30:00Z')
    test('2024-03-10T07:30:00Z', 'UTC', NEW_YORK, '2024-03-10T03:30:00Z')
    // New York skips 02:30, which other time zones do not
    test('2024-03-10T02:30:00Z', 'UTC', 'Europe/Kiev', '2024-03-10T04:30:00Z')
  })

  it('gives an invalid date for an invalid date and for a result out of the range of Date', () => {
    test('invalid', null, null, 'invalid')
    test('invalid', 'UTC', 'UTC', 'invalid')
    test('invalid', 'UTC', 'Europe/Kiev', 'invalid')
    test('invalid', 'Europe/Kiev', 'UTC', 'invalid')
    // The last date that Date can hold
    const dateMax = '+275760-09-13T00:00:00Z'
    test(dateMax, 'UTC', 'Asia/Tokyo', 'invalid')
    test(dateMax, 'Europe/Kiev', 'Asia/Tokyo', 'invalid')
  })

  it('an unknown time zone throws', () => {
    expect(() => convertTimeZone(new Date(0), 'UTC', 'Unknown/Zone')).toThrow(
      RangeError,
    )
    expect(() => convertTimeZone(new Date(0), 'Unknown/Zone', 'UTC')).toThrow(
      RangeError,
    )
  })

  it('null as a time zone means the local one', () => {
    const date = new Date('2020-01-01T00:00:00Z')
    const time = date.getTime()
    const localOffset = -date.getTimezoneOffset() * 60 * 1000
    const losAngelesOffset = -8 * 60 * 60 * 1000
    const losAngeles = 'America/Los_Angeles'

    expect(convertTimeZone(date, null, 'UTC').getTime()).toBe(
      time - localOffset,
    )
    expect(convertTimeZone(date, 'UTC', null).getTime()).toBe(
      time + localOffset,
    )
    expect(convertTimeZone(date, null, losAngeles).getTime()).toBe(
      time - localOffset + losAngelesOffset,
    )
    expect(convertTimeZone(date, losAngeles, null).getTime()).toBe(
      time + localOffset - losAngelesOffset,
    )
  })
})
