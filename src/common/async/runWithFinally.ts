import { promiseFinally } from './promise/promiseFinally'
import type {
  PromiseLikeOrValue,
  PromiseOrValue,
} from 'src/common/types/common'
import { isPromiseLike } from './promise/isPromiseLike'
import { promiseLikeToPromise } from './promise/promiseLikeToPromise'

/**
 * Does the same as an async function with this body:
 * ```
 * const context = await init()
 * try {
 *   return await func(context)
 * } finally {
 *   await onFinally()
 * }
 * ```
 * But if none of init, func, and onFinally returns a promise, it returns or throws at once, without a promise.
 * Without init, func gets undefined. Without onFinally, nothing runs after func
 */
export function runWithFinally<Context, Result>(
  init: (() => PromiseLikeOrValue<Context>) | null | undefined,
  func: (context: Context) => PromiseLike<Result>,
  onFinally: (() => unknown) | null | undefined,
): Promise<Result>
export function runWithFinally<Context, Result>(
  init: () => PromiseLike<Context>,
  func: (context: Context) => PromiseLikeOrValue<Result>,
  onFinally: (() => unknown) | null | undefined,
): Promise<Result>
export function runWithFinally<Context, Result>(
  init: (() => PromiseLikeOrValue<Context>) | null | undefined,
  func: (context: Context) => PromiseLikeOrValue<Result>,
  onFinally: (() => unknown) | null | undefined,
): PromiseOrValue<Result>
// eslint-disable-next-line sonarjs/function-return-type -- It returns without a promise while init, func, and onFinally return no promise, by design
export function runWithFinally<Context, Result>(
  init: (() => PromiseLikeOrValue<Context>) | null | undefined,
  func: (context: Context) => PromiseLikeOrValue<Result>,
  onFinally: (() => unknown) | null | undefined,
): PromiseOrValue<Result> {
  const contextOrPromise = init ? init() : (undefined as Context)
  if (!isPromiseLike(contextOrPromise)) {
    return promiseLikeToPromise(
      runFuncWithFinally(func, onFinally, contextOrPromise),
    )
  }
  return promiseLikeToPromise(contextOrPromise).then(context =>
    runFuncWithFinally(func, onFinally, context),
  )
}

// The part of runWithFinally after init. It is a function of the module, because a function inside runWithFinally would
// be created anew by every call. With such a function, a synchronous call took 6 to 21 times as long in Node.js 22, and
// it allocated 64 bytes more
// eslint-disable-next-line sonarjs/function-return-type -- It returns without a promise while func and onFinally return no promise, by design
function runFuncWithFinally<Context, Result>(
  func: (context: Context) => PromiseLikeOrValue<Result>,
  onFinally: (() => unknown) | null | undefined,
  context: Context,
): PromiseLikeOrValue<Result> {
  if (!onFinally) {
    return func(context)
  }

  let result: Result
  try {
    const resultOrPromise = func(context)
    if (isPromiseLike(resultOrPromise)) {
      return promiseFinally(promiseLikeToPromise(resultOrPromise), onFinally)
    }
    result = resultOrPromise
  } catch (err) {
    const voidOrPromise = onFinally()
    if (!isPromiseLike(voidOrPromise)) {
      throw err
    }
    return promiseLikeToPromise(voidOrPromise).then(() => {
      throw err
    })
  }

  // Called after the try, because the catch above would call onFinally
  // a second time for an error that onFinally throws
  const voidOrPromise = onFinally()
  if (!isPromiseLike(voidOrPromise)) {
    return result
  }
  return promiseLikeToPromise(voidOrPromise).then(() => result)
}
