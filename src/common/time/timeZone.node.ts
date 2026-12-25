import { afterEach, describe, expect, it, vi } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'
import { convertTimeZone } from './timeZone'

describe('convertTimeZone', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  // Every half an hour of a month
  function getDates(start: string) {
    return Array.from(
      { length: 31 * 48 },
      (_, i) => new Date(Date.parse(start) + i * 30 * 60 * 1000),
    )
  }

  // Node.js takes the local time zone from the environment variable TZ, also when it changes while Node.js runs
  function testLocal(timeZone: string, dates: Date[]) {
    vi.stubEnv('TZ', timeZone)
    expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(timeZone)

    const other = 'Asia/Tokyo'
    expect(dates.map(o => convertTimeZone(o, null, other))).toEqual(
      dates.map(o => convertTimeZone(o, timeZone, other)),
    )
    expect(dates.map(o => convertTimeZone(o, other, null))).toEqual(
      dates.map(o => convertTimeZone(o, other, timeZone)),
    )
  }

  it('the local time zone gives the same dates as its name', () => {
    // The clocks of New York, Berlin, and Lord Howe change in both months
    const dates = [
      ...getDates('2024-03-08T00:00:00Z'),
      ...getDates('2024-10-04T00:00:00Z'),
    ]
    testLocal('America/New_York', dates)
    testLocal('Europe/Berlin', dates)
    testLocal('Australia/Lord_Howe', dates)
    // The clocks of Monrovia were 44 minutes and 30 seconds behind UTC until 1972
    testLocal('Africa/Monrovia', getDates('1970-01-01T00:00:00Z'))
  })

  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./timeZone.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(872)
  })
})
