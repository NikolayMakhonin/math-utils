import { convertTimeZone } from 'src/common/time/timeZone'

/**
 * Gives `date` as a text of the form `YYYY-MM-DD HH:mm:ss`, by the clocks of timeZone. Without timeZone, it takes the
 * local time zone.
 * The argument dateTimeSeparator replaces the space, and timeSeparator replaces the colons.
 * A year above 9999 takes more digits. Throws for a negative year.
 * Returns 'Invalid Date' for an invalid date, also when timeZone moves it out of the range of Date
 */
export function formatDate(
  date: Date,
  timeZone?: null | string,
  dateTimeSeparator?: null | string,
  timeSeparator?: null | string,
): string {
  // The UTC getters of dateShown give the time that the clocks of timeZone show at the moment `date`
  const dateShown = convertTimeZone(date, 'UTC', timeZone)
  const yearNumber = dateShown.getUTCFullYear()
  // The date is also invalid when timeZone moves it out of the range of Date
  if (Number.isNaN(yearNumber)) {
    return 'Invalid Date'
  }
  if (yearNumber < 0) {
    throw new Error(
      `[formatDate] Negative year (${yearNumber}) is not supported`,
    )
  }

  const year = String(yearNumber).padStart('YYYY'.length, '0')
  const month = pad(dateShown.getUTCMonth() + 1)
  const day = pad(dateShown.getUTCDate())
  const hours = pad(dateShown.getUTCHours())
  const minutes = pad(dateShown.getUTCMinutes())
  const seconds = pad(dateShown.getUTCSeconds())

  const separator = timeSeparator ?? ':'
  return `${year}-${month}-${day}${dateTimeSeparator ?? ' '}${hours}${separator}${minutes}${separator}${seconds}`
}

// Puts a zero before a number of one digit
function pad(value: number): string {
  const text = String(value)
  return text.length === 1 ? `0${text}` : text
}
