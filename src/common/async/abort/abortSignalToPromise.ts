import type { IAbortSignalFast } from '@flemist/abort-controller-fast'

export type AbortSignalToPromiseOptions = {
  /** Resolves the promise at the abort in place of rejecting it */
  dontThrow?: null | boolean
}

/**
 * Gives a promise that rejects with the reason of the abort when abortSignal aborts, or at once if it is aborted
 * already. Without a signal, or if the signal never aborts, the promise never settles. Its subscription stays on the
 * signal until the abort, so many calls with one signal that lives long hold more and more memory
 */
export function abortSignalToPromise(
  abortSignal: IAbortSignalFast | null | undefined,
  options?: null | AbortSignalToPromiseOptions,
): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    abortSignal?.subscribe(reason => {
      if (options?.dontThrow) {
        resolve()
      } else {
        // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- The promise has to reject with the reason of the abort itself, and this can be a value of any type
        reject(reason)
      }
    })
  })
}
