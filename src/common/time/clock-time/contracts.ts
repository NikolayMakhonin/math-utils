/** Elapsed time and timers, like performance.now() and setTimeout(), which a test can replace by a mock */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- The type of a handle differs between the clocks. With the type `any`, a variable that is typed for a handle of setTimeout() takes the handles of every clock
export interface IClockTime<Handle = any> {
  /** Milliseconds elapsed since an arbitrary moment, like performance.now() */
  value(): number
  /** A number that is greater by at least 1 than value() and than the previous result of valueUnique() */
  valueUnique(): number
  /**
   * Like setTimeout() of browsers and Node.js, but throws a RangeError for NaN and for a timeout above TIMEOUT_MAXIMUM.
   * In these two cases, setTimeout() would not wait, but run the handler far too early
   */
  setTimeout(handler: () => void, timeout: number): Handle
  /** Like clearTimeout(), so it ignores null, undefined, and the handle of a timer that has run */
  clearTimeout(handle: Handle | null | undefined): void
}

/**
 * The largest timeout of IClockTime.setTimeout() in milliseconds, about 24.8 days. setTimeout() of browsers and Node.js
 * does not wait longer
 */
export const TIMEOUT_MAXIMUM = 2147483647
