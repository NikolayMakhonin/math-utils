import { type IClockTime, TIMEOUT_MAXIMUM } from './contracts'

/** The clock of performance.now() and of the timers of the platform */
export class ClockTimeReal implements IClockTime {
  #timeUnique = 0

  value(): number {
    return performance.now()
  }

  valueUnique(): number {
    const next = Math.max(this.#timeUnique, this.value()) + 1
    this.#timeUnique = next
    return next
  }

  /* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument -- By the interface
     IClockTime, a handle has the type any */
  setTimeout(handler: () => void, timeout: number): any {
    // The negated comparison also rejects NaN
    if (!(timeout <= TIMEOUT_MAXIMUM)) {
      throw new RangeError(
        `[ClockTimeReal][setTimeout] timeout (${timeout}) should be <= ${TIMEOUT_MAXIMUM}`,
      )
    }
    return setTimeout(handler, timeout)
  }

  clearTimeout(handle: any): void {
    clearTimeout(handle)
  }
  /* eslint-enable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument */
}

export const clockTimeReal = /* @__PURE__ */ new ClockTimeReal()
