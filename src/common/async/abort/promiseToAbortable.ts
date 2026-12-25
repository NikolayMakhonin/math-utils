import type {
  IAbortSignalFast,
  IUnsubscribe,
} from '@flemist/abort-controller-fast'
import { EMPTY_FUNC } from 'src/common/constants'
import { rejectAsResolve } from 'src/common/async/promise/rejectAsResolve'

/**
 * Gives a promise that settles as the given one does, but rejects as soon as abortSignal aborts, with the reason of the
 * abort. The abort does not stop the work behind the given promise. If that promise rejects after the abort, its error
 * is dropped and not reported as an unhandled rejection. Without a signal, it gives back the given promise itself
 */
export function promiseToAbortable<T>(
  abortSignal: IAbortSignalFast | null | undefined,
  promise: Promise<T>,
): Promise<T> {
  if (!abortSignal) {
    return promise
  }

  return new Promise<T>(function executor(resolve) {
    // Does nothing until subscribe returns, because subscribe calls onReject before it returns when the signal is
    // aborted already
    let unsubscribe: IUnsubscribe = EMPTY_FUNC
    function onResolve(value: T) {
      unsubscribe()
      resolve(value)
    }

    function onReject(reason: unknown) {
      unsubscribe()
      rejectAsResolve(resolve, reason)
    }

    // Subscribes before the call of promise.then, because the then method of a subclass of Promise can call onResolve
    // or onReject before it returns. These two remove the subscription, so it must exist by that moment
    unsubscribe = abortSignal.subscribe(onReject)
    // This call is needed also if the signal is aborted already. Without it, nothing would handle a later rejection of
    // the promise
    promise.then(onResolve, onReject)
  })
}
