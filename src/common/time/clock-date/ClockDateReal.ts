import type { NumberRange } from 'src/common/types/common'
import { type IClockTime, clockTimeReal } from '../clock-time'
import type { IClockDate } from './contracts'

export type ClockDateRealOptions = {
  /** Counts the time between updates. Default: clockTimeReal */
  clockTime?: null | IClockTime
}

/**
 * Like Date.now(), but can be corrected to real time by updateDate or updateOffset. Before the first update, value() is
 * Date.now(). After it, value() advances with the elapsed time, so setting the device clock back does not change it.
 * If Date.now() jumps ahead of the elapsed time by more than DATE_JUMP_MINIMUM, value() jumps with it, because the
 * device may have slept
 */
export class ClockDateReal implements IClockDate {
  readonly #clockTime: IClockTime
  // The origin of a date is the value that the date had when clockTime showed 0, like performance.timeOrigin. So a date
  // that advances with the elapsed time is its origin plus clockTime.value()
  /** The origin of value(), or null before the first update */
  #dateOrigin: number | null = null
  /** The origin of dateMinimum, or null while dateMinimum is null */
  #dateMinimumOrigin: number | null = null
  /** The origin of Date.now() at its last reading. It moves when Date.now() jumps */
  #dateDeviceOrigin = 0
  /** The last result of valueUnique() */
  #dateUnique = 0

  constructor(options?: null | ClockDateRealOptions) {
    this.#clockTime = options?.clockTime ?? clockTimeReal
  }

  /** Milliseconds that value() adds to Date.now() at this moment, or null before the first update */
  get offset(): number | null {
    return this.#dateOrigin == null ? null : this.value() - Date.now()
  }

  /**
   * The earliest date that real time can have at this moment. It comes from the last update and advances with the
   * elapsed time. It is null before the first update, and after updateOffset(offset, null)
   */
  get dateMinimum(): number | null {
    return this.#dateMinimumOrigin == null
      ? null
      : Math.floor(this.#dateMinimumOrigin + this.#clockTime.value())
  }

  /**
   * Corrects value() by a measured range of real time. If value() lies outside the range, moves it into the range. Sets
   * dateMinimum to the lower end of the range. Throws unless the range holds two finite numbers with `from <= to`.
   * Call it right after the measurement, because real time leaves the range while other code runs
   */
  updateDate(range: NumberRange): void {
    const [from, to] = range
    if (!(Number.isFinite(from) && Number.isFinite(to) && from <= to)) {
      throw new Error(
        `[ClockDateReal][updateDate] range ([${from}, ${to}]) should hold two finite numbers with from <= to`,
      )
    }
    const date = this.value()
    // eslint-disable-next-line @typescript-eslint/no-magic-numbers -- It takes the middle of the range
    this.#setValue(date < from || date > to ? (from + to) / 2 : date, from)
  }

  /**
   * Sets offset and dateMinimum. After the call, value() is Date.now() plus offset, but not less than dateMinimum.
   * Throws if a given number is not finite
   */
  updateOffset(offset: number, dateMinimum: number | null): void {
    if (!Number.isFinite(offset)) {
      throw new Error(
        `[ClockDateReal][updateOffset] offset (${offset}) should be a finite number`,
      )
    }
    if (dateMinimum != null && !Number.isFinite(dateMinimum)) {
      throw new Error(
        `[ClockDateReal][updateOffset] dateMinimum (${dateMinimum}) should be a finite number or null`,
      )
    }
    const date = Date.now() + offset
    this.#setValue(Math.max(date, dateMinimum ?? date), dateMinimum)
  }

  value(): number {
    const date = Date.now()
    if (this.#dateOrigin == null) {
      return date
    }
    const time = this.#clockTime.value()
    const dateDeviceOrigin = date - time
    // Between the last reading and this one, Date.now() advanced by this much more than the elapsed time
    const dateJump = dateDeviceOrigin - this.#dateDeviceOrigin
    this.#dateDeviceOrigin = dateDeviceOrigin
    // While the device sleeps, clockTime may stand still, so value() has to take the time of the sleep from Date.now().
    // A device clock set forward gives the same jump, so value() follows it too
    if (dateJump > DATE_JUMP_MINIMUM) {
      this.#dateOrigin += dateJump
    }
    return Math.floor(this.#dateOrigin + time)
  }

  /**
   * Like value(), but greater by at least 1 than value() and than the previous result.
   * If an update sets value() more than 10 minutes below the previous result, the next result is value() + 1
   */
  valueUnique(): number {
    const next = Math.max(this.#dateUnique, this.value()) + 1
    this.#dateUnique = next
    return next
  }

  /** Sets value() and dateMinimum to the given dates at this moment */
  #setValue(date: number, dateMinimum: number | null): void {
    const time = this.#clockTime.value()
    this.#dateOrigin = date - time
    this.#dateMinimumOrigin = dateMinimum == null ? null : dateMinimum - time
    this.#dateDeviceOrigin = Date.now() - time
    // After an update moves value() far back, valueUnique() restarts from value(). Otherwise valueUnique() would stay
    // above value() by the whole move for as long as this ClockDateReal exists
    if (this.#dateUnique - date > DATE_UNIQUE_AHEAD_MAXIMUM) {
      console.warn(
        `[ClockDateReal][setValue] value() moved back below the last valueUnique() by ${this.#dateUnique - date} ms`,
      )
      this.#dateUnique = 0
    }
  }
}

export const clockDateReal = /* @__PURE__ */ new ClockDateReal()

// A second is far more than the rounding errors of Date.now() and performance.now(). Smaller jumps are ignored, so each
// of them can leave value() wrong by up to a second. Internet time is no more exact, because servers send whole seconds
/**
 * A jump of Date.now() ahead of the elapsed time by more than this many milliseconds counts as a sleep of the device or
 * as a device clock set forward
 */
export const DATE_JUMP_MINIMUM = 1000

// After an update, valueUnique() can stay ahead of value() by up to 10 minutes. An update that moves value() back by
// more corrects a device clock that was set wrong, not the drift of a clock that was right
const DATE_UNIQUE_AHEAD_MAXIMUM = 600_000
