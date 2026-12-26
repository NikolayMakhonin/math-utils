import {
  AbortControllerFast,
  AbortError,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'
import { runWithFinally } from 'src/common/async/runWithFinally'
import type {
  PromiseLikeOrValue,
  PromiseOrValue,
} from 'src/common/types/common'

// The reason with which the signal of a call aborts when func has ended. All calls share this error, because the
// creation of a new one took 98% or more of the time of a call whose func ended without an error (Node.js 22)
const ABORT_REASON_ENDED = /* @__PURE__ */ new AbortError(
  '[useAbortController] func has ended',
)

/**
 * Calls func with a new abort signal, and gives the result or the error of func. When func ends, the signal aborts with
 * an AbortError, so that work that func has left running with this signal can stop. A func that returns a promise ends
 * when this promise settles
 */
export function useAbortController<T>(
  func: (abortSignal: IAbortSignalFast) => PromiseLike<T>,
): Promise<T>
export function useAbortController<T>(
  func: (abortSignal: IAbortSignalFast) => PromiseLikeOrValue<T>,
): PromiseOrValue<T>
export function useAbortController<T>(
  func: (abortSignal: IAbortSignalFast) => PromiseLikeOrValue<T>,
): PromiseOrValue<T> {
  const abortController = new AbortControllerFast()
  return runWithFinally(
    null,
    () => func(abortController.signal),
    () => {
      abortController.abort(ABORT_REASON_ENDED)
    },
  )
}
