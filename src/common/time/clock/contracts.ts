import type { IClockDate } from '../clock-date'
import type { IClockTime } from '../clock-time'

/**
 * A clock of dates and a clock of elapsed time and timers. Code that needs any of them takes both as one option, so a
 * test replaces them together
 */
export interface IClock {
  /** Its value() is the current date, like Date.now() */
  readonly date: IClockDate
  /** Its value() is the elapsed time, like performance.now(), and its setTimeout() starts a timer */
  readonly time: IClockTime
}
