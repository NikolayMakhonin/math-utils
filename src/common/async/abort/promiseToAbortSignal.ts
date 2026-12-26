import {
  AbortControllerFast,
  AbortError,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'

// The reason with which the signal of a call aborts when the promise of the call has resolved. All calls share this
// error, because the creation of a new one took about 99% of the time from such a call to its abort (Node.js 22)
const ABORT_REASON_RESOLVED = /* @__PURE__ */ new AbortError(
  '[promiseToAbortSignal] the promise has resolved',
)

/**
 * Gives an abort signal that aborts when the promise resolves or rejects. If the promise rejects, the reason of the
 * abort is that of the rejection. If the promise resolves, or if it rejects with undefined, the reason is an AbortError
 */
export function promiseToAbortSignal(
  promise: PromiseLike<unknown>,
): IAbortSignalFast {
  const abortController = new AbortControllerFast()
  promise.then(
    () => abortController.abort(ABORT_REASON_RESOLVED),
    (reason: unknown) => abortController.abort(reason),
  )
  return abortController.signal
}
