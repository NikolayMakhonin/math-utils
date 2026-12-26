import { delay } from 'src/common/async/wait/delay'
import { TIMEOUT_MAXIMUM } from 'src/common/time/clock-time'

let delayOnErrorPromise: Promise<void> | null = null
let delayOnErrorTime: number | null = null

/**
 * Sets the time of the delay on error in milliseconds, which takes the place of the environment variable
 * DELAY_ON_ERROR. With a time of 0 or less, no delay starts. A delay that has started already does not change
 */
export function delayOnErrorSet(time: number): void {
  delayOnErrorTime = time
}

/**
 * Starts the delay on error, during which a person can look at what the error has left, such as the page of a failed
 * test. Gives a promise that resolves after the delay.
 * A process has only one such delay. Every later call gives the promise of the first one, also after the delay has
 * passed.
 * The time comes from delayOnErrorSet or, if nobody has called it, from the environment variable DELAY_ON_ERROR, in
 * milliseconds. Without a time, and with a time of 0 or less, no delay starts, and the result is undefined. The same
 * happens for a time that is not a number or is above TIMEOUT_MAXIMUM, but then the function also logs an error
 */
export function delayOnErrorCall(): Promise<void> | undefined {
  if (delayOnErrorPromise) {
    return delayOnErrorPromise
  }
  // Number gives NaN for a text such as 30s, while parseInt would take 30 from it
  const time = delayOnErrorTime ?? Number(process.env.DELAY_ON_ERROR ?? 0)
  if (time <= 0) {
    return undefined
  }
  // The negation also catches NaN
  if (!(time <= TIMEOUT_MAXIMUM)) {
    // It only logs, because a throw here would replace the error of the failed test
    console.error(
      `[test][delayOnError] no delay started, because its time (${time}) is not a number of milliseconds up to ${TIMEOUT_MAXIMUM}` +
        `; DELAY_ON_ERROR: ${process.env.DELAY_ON_ERROR}`,
    )
    return undefined
  }
  console.log(`[test][delayOnError] Delay on error: ${time} ms`)
  delayOnErrorPromise = delay(time)
  return delayOnErrorPromise
}

/** Gives the promise of the delay that delayOnErrorCall has started, or null if none has started */
export function delayOnErrorWait(): Promise<void> | null {
  return delayOnErrorPromise
}
