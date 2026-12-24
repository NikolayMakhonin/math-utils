import { formatDate } from './formatDate'

/**
 * Like formatDate, but gives `YYYY-MM-DD_HH-mm-ss`, which every operating system allows in the name of a file.
 * The default is the local time zone. Returns 'Invalid Date' for an invalid date. Throws for a negative year
 */
export function formatDateFileName(
  date: Date,
  timeZone?: null | string,
): string {
  return formatDate(date, timeZone, '_', '-')
}
