import {
  AbortControllerFast,
  type IAbortControllerFast,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'
import { type IClock, clockReal } from 'src/common/time/clock'
import { TimeoutError } from './TimeoutError'

/** A timeout and an abort signal. Each of the two aborts the operation that gets them */
export type TimeoutArgs = {
  abortSignal?: null | IAbortSignalFast
  /**
   * Milliseconds, measured by `clock`. null and undefined mean no timeout. A timeout of 0 or less passes as soon as a
   * timer can fire
   */
  timeout?: null | number
  /** Default: clockReal */
  clock?: null | IClock
}

/**
 * Creates an abort controller for an operation that has a timeout. The controller aborts with a TimeoutError when the
 * timeout passes, and with the reason of `abortSignal` when that signal aborts.
 * Abort the controller yourself when the operation ends. This stops the timer and removes the subscription to
 * `abortSignal`.
 * Without a timeout it returns null, also if `abortSignal` is given. The operation can then take `abortSignal` itself.
 * Throws if the timeout is NaN or above TIMEOUT_MAXIMUM
 */
export function timeoutAbortController(
  args: undefined | null | TimeoutArgs,
): IAbortControllerFast | null {
  if (args?.timeout == null) {
    return null
  }
  const { timeout, abortSignal } = args
  const { time } = args.clock ?? clockReal
  const abortController = new AbortControllerFast()
  const timer: unknown = time.setTimeout(() => {
    abortController.abort(
      new TimeoutError(
        `[timeoutAbortController] the timeout of ${timeout} ms has passed`,
      ),
    )
  }, timeout)
  const unsubscribe = abortSignal?.subscribe(reason => {
    abortController.abort(reason)
  })
  abortController.signal.subscribe(() => {
    time.clearTimeout(timer)
    unsubscribe?.()
  })
  return abortController
}
