/**
 * Returns the date at which the clocks of timeZoneFrom show the time that the clocks of timeZoneTo show at the moment
 * `date`. So the local getters of the result give the time of timeZoneTo when timeZoneFrom is not set, and its UTC
 * getters give it when timeZoneFrom is 'UTC'.
 * A time zone is a name such as 'Asia/Tokyo'. Without a name, it is the local time zone.
 * When the clocks of timeZoneFrom go forward, they skip some times. Such a time comes out earlier or later by as much
 * as they skip.
 * Returns an invalid date for an invalid date and for a result out of the range of Date. Throws for an unknown time
 * zone
 */
export function convertTimeZone(
  date: Date,
  timeZoneFrom?: null | string,
  timeZoneTo?: null | string,
): Date {
  // The UTC clocks show at the moment `dateTo` what the clocks of timeZoneTo show at the moment `date`
  const dateTo = date.getTime() + getTimeZoneOffset(date, timeZoneTo)
  const offset = getTimeZoneOffset(date, timeZoneFrom)
  const result = new Date(dateTo - offset)
  const offsetResult = getTimeZoneOffset(result, timeZoneFrom)
  // If the offsets differ, the clocks of timeZoneFrom change between `date` and `result`, and the offset at `result` is
  // the right one
  if (offsetResult !== offset) {
    result.setTime(dateTo - offsetResult)
  }
  return result
}

// How many milliseconds the clocks of timeZone are ahead of the UTC clocks at the moment `date`. The number is negative
// if they are behind, and NaN for an invalid date
function getTimeZoneOffset(
  date: Date,
  timeZone: null | undefined | string,
): number {
  // UTC needs no formatting, which is by far the slowest part of this function
  if (timeZone === 'UTC') {
    return 0
  }
  if (timeZone == null) {
    return calcOffset(
      date,
      date.getDate(),
      date.getHours(),
      date.getMinutes(),
      date.getSeconds(),
    )
  }
  // Intl.DateTimeFormat throws for an invalid date
  if (Number.isNaN(date.getTime())) {
    return NaN
  }
  let day = 0
  let hours = 0
  let minutes = 0
  let seconds = 0
  const parts = getDateTimeFormat(timeZone).formatToParts(date)
  for (let i = 0, len = parts.length; i < len; i++) {
    const { type, value } = parts[i]
    if (type === 'day') {
      day = Number(value)
    } else if (type === 'hour') {
      hours = Number(value)
    } else if (type === 'minute') {
      minutes = Number(value)
    } else if (type === 'second') {
      seconds = Number(value)
    }
  }
  return calcOffset(date, day, hours, minutes, seconds)
}

// The same offset for clocks that show the given day of the month, hours, minutes, and seconds at the moment `date`
function calcOffset(
  date: Date,
  day: number,
  hours: number,
  minutes: number,
  seconds: number,
): number {
  const offset =
    (hours - date.getUTCHours()) * HOUR +
    (minutes - date.getUTCMinutes()) * MINUTE +
    (seconds - date.getUTCSeconds()) * SECOND
  if (day === date.getUTCDate()) {
    return offset
  }
  // An offset is shorter than a day, so another day of the month is the next or the previous day
  return offset < 0 ? offset + DAY : offset - DAY
}

// Durations in milliseconds
const SECOND = 1000
const MINUTE = 60000
const HOUR = 3600000
const DAY = 86400000

// Creating Intl.DateTimeFormat is expensive, so one instance per time zone is reused
const dateTimeFormats = new Map<string, Intl.DateTimeFormat>()

function getDateTimeFormat(timeZone: string): Intl.DateTimeFormat {
  let dateTimeFormat = dateTimeFormats.get(timeZone)
  if (dateTimeFormat == null) {
    dateTimeFormat = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
    dateTimeFormats.set(timeZone, dateTimeFormat)
  }
  return dateTimeFormat
}
