import { describe, expect, it } from 'vitest'
import { formatDate } from './formatDate'

describe('formatDate', () => {
  function test(date: Date, timeZone: string | null, expected: string) {
    expect(formatDate(date, timeZone)).toBe(expected)
  }

  it('base', () => {
    test(new Date('2020-01-02T03:04:05.678Z'), 'UTC', '2020-01-02 03:04:05')
    test(new Date('2020-10-11T12:13:14Z'), 'UTC', '2020-10-11 12:13:14')
    test(new Date('0001-01-01T00:00:00Z'), 'UTC', '0001-01-01 00:00:00')
    test(new Date('9999-12-31T23:59:59Z'), 'UTC', '9999-12-31 23:59:59')
    test(new Date('+010000-01-01T00:00:00Z'), 'UTC', '10000-01-01 00:00:00')
    test(new Date(8.64e15), 'UTC', '275760-09-13 00:00:00')
  })

  it('gives the time of timeZone, and without it the time of the local time zone', () => {
    test(new Date('2020-01-02T03:04:05Z'), 'Asia/Tokyo', '2020-01-02 12:04:05')
    test(new Date('2020-01-02T20:00:00Z'), 'Asia/Tokyo', '2020-01-03 05:00:00')
    test(
      new Date('2020-01-01T00:00:00Z'),
      'America/New_York',
      '2019-12-31 19:00:00',
    )
    const date = new Date(2020, 0, 2, 3, 4, 5)
    test(date, null, '2020-01-02 03:04:05')
  })

  it('dateTimeSeparator replaces the space, and timeSeparator replaces the colons', () => {
    const date = new Date('2020-01-02T03:04:05Z')
    expect(formatDate(date, 'UTC', 'T')).toBe('2020-01-02T03:04:05')
    expect(formatDate(date, 'UTC', '_', '-')).toBe('2020-01-02_03-04-05')
  })

  it("gives 'Invalid Date' for an invalid date", () => {
    test(new Date(NaN), 'UTC', 'Invalid Date')
    test(new Date(NaN), null, 'Invalid Date')
    test(new Date(NaN), 'Asia/Tokyo', 'Invalid Date')
  })

  it("gives 'Invalid Date' if the time of timeZone lies outside the range of Date", () => {
    test(new Date(8.64e15), 'Asia/Tokyo', 'Invalid Date')
  })

  it('negative year throws', () => {
    const error = new Error('[formatDate] Negative year (-1) is not supported')
    expect(() =>
      formatDate(new Date('-000001-06-15T00:00:00Z'), 'UTC'),
    ).toThrow(error)
    // In New York, 0000-01-01 00:00 UTC is still in year -1
    const date = new Date('0000-01-01T00:00:00Z')
    expect(formatDate(date, 'UTC')).toBe('0000-01-01 00:00:00')
    expect(() => formatDate(date, 'America/New_York')).toThrow(error)
  })
})
