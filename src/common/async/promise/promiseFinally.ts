import { isPromiseLike } from './isPromiseLike'

/**
 * Like promise.finally(onFinally), but works for every object or function with a then method, also for one without a
 * finally method. If onFinally is null or undefined, it returns the given promise itself.
 * Otherwise it returns the new promise that the then method gives. The type of the result is that of the given promise,
 * but a member that code has added to the given promise object is missing in the new one
 */
export function promiseFinally<TPromise extends PromiseLike<unknown>>(
  promise: TPromise,
  onFinally: (() => unknown) | null | undefined,
): TPromise {
  if (!onFinally) {
    return promise
  }

  // The two checks of isPromiseLike look superfluous, because the functions below take every value of onFinally. But
  // without the checks, a call whose onFinally returns no promise took 2.0 to 2.8 times as long
  return promise.then(
    result => {
      const voidOrPromise = onFinally()
      if (!isPromiseLike(voidOrPromise)) {
        return result
      }
      return resolveAfter(voidOrPromise, result)
    },
    (err: unknown) => {
      const voidOrPromise = onFinally()
      if (!isPromiseLike(voidOrPromise)) {
        throw err
      }
      return rejectAfter(voidOrPromise, err)
    },
  ) as TPromise
}

// These two functions wait for the promise that onFinally has returned. After it, resolveAfter gives the value of the
// promise that promiseFinally got, and rejectAfter throws its error.
// They stand outside of the callbacks above, because an arrow function inside a callback cost 40 bytes at every call,
// also when onFinally returned no promise.
// Promise.resolve reads the promise of onFinally as await does. Without it, the value would be lost if the then method
// of that promise returns nothing
function resolveAfter<T>(
  promise: PromiseLike<unknown>,
  result: T,
): PromiseLike<T> {
  return Promise.resolve(promise).then(() => result)
}

function rejectAfter(
  promise: PromiseLike<unknown>,
  err: unknown,
): PromiseLike<never> {
  return Promise.resolve(promise).then(() => {
    throw err
  })
}
