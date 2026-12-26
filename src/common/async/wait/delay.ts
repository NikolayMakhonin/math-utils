import type {
  IAbortSignalFast,
  IUnsubscribe,
} from '@flemist/abort-controller-fast'
import { EMPTY_FUNC } from 'src/common/constants'
import { type IClock, clockReal } from 'src/common/time/clock'
import { TIMEOUT_MAXIMUM } from 'src/common/time/clock-time'
import {
  promiseRejected,
  rejectAsResolve,
} from 'src/common/async/promise/rejectAsResolve'

/**
 * Like setTimeout() as a promise: it resolves after `milliseconds`, measured by `clock`, which is clockReal by default.
 * If abortSignal aborts before that, the promise rejects with the reason of the abort.
 * If `milliseconds` is missing or <= 0, there is no wait. The promise is then resolved from the start, or rejected if
 * abortSignal is aborted already.
 * Throws, and gives no promise, if `milliseconds` is NaN, Infinity, -Infinity, or above TIMEOUT_MAXIMUM, the largest
 * timeout of setTimeout()
 */
export function delay(
  milliseconds: number | null | undefined,
  abortSignal?: null | IAbortSignalFast,
  clock?: null | IClock,
): Promise<void> {
  const timeout = milliseconds ?? 0
  if (!Number.isFinite(timeout)) {
    throw new TypeError(
      `[delay] milliseconds (${timeout}) should be a finite number`,
    )
  }
  // The clock checks this limit too, but its error would only reject the promise, because the clock is called while the
  // promise is created. A caller that ignores the rejection by an abort would then ignore this error too
  if (timeout > TIMEOUT_MAXIMUM) {
    throw new RangeError(
      `[delay] milliseconds (${timeout}) should be <= ${TIMEOUT_MAXIMUM}`,
    )
  }
  if (abortSignal?.aborted) {
    return promiseRejected(abortSignal.reason)
  }
  if (timeout <= 0) {
    return Promise.resolve()
  }
  return new Promise<void>(resolve => {
    const { time } = clock ?? clockReal
    let unsubscribe: IUnsubscribe = EMPTY_FUNC
    const handle: unknown = time.setTimeout(() => {
      unsubscribe()
      resolve()
    }, timeout)
    if (abortSignal) {
      unsubscribe = abortSignal.subscribe(reason => {
        time.clearTimeout(handle)
        rejectAsResolve(resolve, reason)
      })
    }
  })
}
