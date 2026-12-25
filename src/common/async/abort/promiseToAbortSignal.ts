import {
  AbortControllerFast,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'

/**
 * Gives an abort signal that aborts when the promise resolves or rejects. If the promise rejects, the reason of the
 * abort is that of the rejection. If the promise resolves, or if it rejects with undefined, the reason is an AbortError
 */
export function promiseToAbortSignal(
  promise: PromiseLike<unknown>,
): IAbortSignalFast {
  const abortController = new AbortControllerFast()
  promise.then(
    () => abortController.abort(),
    (reason: unknown) => abortController.abort(reason),
  )
  return abortController.signal
}
