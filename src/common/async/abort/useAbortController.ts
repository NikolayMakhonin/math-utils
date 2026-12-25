import {
  AbortControllerFast,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'
import { runWithFinally } from 'src/common/async/runWithFinally'
import type {
  PromiseLikeOrValue,
  PromiseOrValue,
} from 'src/common/types/common'

/**
 * Calls func with a new abort signal, and gives its result or its error. When func ends, it aborts the signal, so that
 * all work that func has started with this signal stops too. A func that returns a promise ends when this promise
 * settles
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
      abortController.abort()
    },
  )
}
