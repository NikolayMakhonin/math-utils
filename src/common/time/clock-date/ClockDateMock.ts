import { type IClockTime, ClockTimeMock } from '../clock-time'
import type { IClockDate } from './contracts'

export type ClockDateMockOptions = {
  /** The clock whose time advances value(). Default: none, so value() changes only by setValue() */
  clockTime?: null | IClockTime
}

/**
 * A clock of dates for tests. value() starts at 0. setValue() sets it, and the time of the option clockTime advances
 * it. Nothing else changes it, so without clockTime it stands still
 */
export class ClockDateMock implements IClockDate {
  readonly #clockTime: IClockTime
  #dateSet = 0
  #timeSet: number
  #dateUnique = 0

  constructor(options?: null | ClockDateMockOptions) {
    this.#clockTime = options?.clockTime ?? new ClockTimeMock()
    this.#timeSet = this.#clockTime.value()
  }

  setValue(date: number): void {
    if (!Number.isFinite(date)) {
      throw new Error(
        `[ClockDateMock][setValue] date (${date}) should be a finite number`,
      )
    }
    this.#dateSet = date
    this.#timeSet = this.#clockTime.value()
  }

  value(): number {
    // The subtraction has to come first, because a sum with a fraction is rounded. At the time 24.1, a date set to 1000
    // would come out as 1000 + 24.1 - 24.1, which is 999.9999999999999
    const timePassed = this.#clockTime.value() - this.#timeSet
    return this.#dateSet + timePassed
  }

  valueUnique(): number {
    const next = Math.max(this.#dateUnique, this.value()) + 1
    this.#dateUnique = next
    return next
  }
}
