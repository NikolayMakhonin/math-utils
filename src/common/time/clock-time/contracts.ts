/** Elapsed time and timers, like performance.now() and setTimeout(), which a test can replace by a mock */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Each clock has handles of its own type, and any lets a variable that is typed for the handle of setTimeout() hold them
export interface IClockTime<Handle = any> {
  /** Milliseconds elapsed since an arbitrary moment, like performance.now() */
  value(): number
  /** Like value(), but greater by at least 1 than value() and than the previous result */
  valueUnique(): number
  /**
   * Like setTimeout(), but throws a RangeError for NaN and for a timeout above TIMEOUT_MAXIMUM, which setTimeout() of
   * browsers and Node.js does not wait for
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
