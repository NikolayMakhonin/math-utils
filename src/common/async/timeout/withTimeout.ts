import {
  AbortError,
  type IAbortControllerFast,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'
import {
  timeoutAbortController,
  type TimeoutArgs,
} from './timeoutAbortController'
import { TimeoutError } from './TimeoutError'
import type { PromiseLikeOrValue } from 'src/common/types/common'
import { promiseToAbortable } from 'src/common/async/abort/promiseToAbortable'
import { toPromise } from 'src/common/async/promise/toPromise'

// The reason with which the signal of a call aborts when the call has ended. All calls share this error, because the
// creation of a new one took about 95% of the time of a call that ends before its timeout (Node.js 22)
const ABORT_REASON_ENDED = /* @__PURE__ */ new AbortError(
  '[withTimeout] the call has ended',
)

/**
 * Calls func and gives its result, but waits for it only until the timeout passes or `args.abortSignal` aborts. The
 * promise then rejects with a TimeoutError, or with the reason of `args.abortSignal`.
 * This does not stop func. The signal that func gets aborts at this moment, so func should stop by itself then.
 * With a timeout, this signal also aborts when the call ends, so that work that func has left running can stop.
 * Without a timeout, func gets `args.abortSignal` itself, or null if there is none.
 * Rejects without a call of func if `args.abortSignal` is aborted already, or if the timeout is NaN or above
 * TIMEOUT_MAXIMUM
 */
export async function withTimeout<T>(
  func: (abortSignal: IAbortSignalFast | null) => PromiseLikeOrValue<T>,
  args: undefined | null | TimeoutArgs,
): Promise<T> {
  const abortController = timeoutAbortController(args)
  const abortSignal = abortController?.signal ?? args?.abortSignal ?? null
  try {
    abortSignal?.throwIfAborted()
    return await promiseToAbortable(abortSignal, toPromise(func(abortSignal)))
  } catch (error) {
    setStackOfTimedOutCall(error, abortController, args)
    throw error
  } finally {
    abortController?.abort(ABORT_REASON_ENDED)
  }
}

/**
 * Makes the stack of the TimeoutError of a call show the async functions that wait for this call, so that the reader of
 * the error finds the call that has timed out. The callback of a timer has created the error, so at first its stack
 * shows only the timer
 */
function setStackOfTimedOutCall(
  error: unknown,
  abortController: IAbortControllerFast | null,
  args: undefined | null | TimeoutArgs,
): void {
  if (
    error instanceof TimeoutError &&
    // A TimeoutError of func or of args.abortSignal belongs to another call, so its stack stays as it is
    error === abortController?.signal.reason &&
    error !== args?.abortSignal?.reason &&
    // Not every browser has captureStackTrace
    'captureStackTrace' in Error
  ) {
    Error.captureStackTrace(error, setStackOfTimedOutCall)
  }
}
