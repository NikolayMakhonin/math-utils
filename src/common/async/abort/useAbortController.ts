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
 * Calls func with a new abort signal and aborts the signal once func ends, by a return, a throw, or the settling of
 * the promise that it returns, so that the work that func started with the signal stops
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
