import type { IAbortSignalFast } from '@flemist/abort-controller-fast'
import { promiseLikeToPromise } from 'src/common/async/promise/promiseLikeToPromise'
import { runWithFinally } from 'src/common/async/runWithFinally'

type WithAbortSignalOptions<T> = {
  func: (abortSignal: IAbortSignalFast | null | undefined) => T
  abortSignal: IAbortSignalFast | null | undefined
  onAbort?: null | Parameters<IAbortSignalFast['subscribe']>[0]
}

type WithAbortSignalResult<T> =
  T extends PromiseLike<infer Value> ? Promise<Value> : T

/**
 * Calls func with abortSignal and gives its result or its error. If the signal is aborted already, it throws the reason
 * of the abort and calls neither func nor onAbort. If the signal aborts while func runs, it calls onAbort. A func that
 * returns a promise runs until this promise settles
 */
export function withAbortSignal<T>(
  options: WithAbortSignalOptions<T>,
): WithAbortSignalResult<T>
export function withAbortSignal({
  func,
  abortSignal,
  onAbort,
}: WithAbortSignalOptions<unknown>): unknown {
  abortSignal?.throwIfAborted()
  // Without a subscription, nothing has to be undone after func, so this path needs no runWithFinally. Through
  // runWithFinally, such a call took 1.9 to 17 times as long in Node.js 22 when func returned no promise
  if (abortSignal == null || onAbort == null) {
    return promiseLikeToPromise(func(abortSignal))
  }
  // A new callback per call, because subscribe of the signal throws for a callback that it holds already, so two calls
  // at the same time with the same onAbort would fail
  const unsubscribe = abortSignal.subscribe(reason => {
    onAbort.call(abortSignal, reason)
  })
  return runWithFinally(null, () => func(abortSignal), unsubscribe)
}
