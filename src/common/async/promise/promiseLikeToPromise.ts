import type {
  PromiseLikeOrValue,
  PromiseOrValue,
} from 'src/common/types/common'
import { isPromiseLike } from './isPromiseLike'

/**
 * Turns an object or a function with a then method into a promise, as Promise.resolve does, but calls this method at
 * once. Gives back a native promise and every other value as they are, so 1 comes back as 1 and not as a promise
 */
export function promiseLikeToPromise<T>(value: PromiseLike<T>): Promise<T>
export function promiseLikeToPromise<T>(
  value: PromiseLikeOrValue<T>,
): PromiseOrValue<T>
// eslint-disable-next-line sonarjs/function-return-type -- A value that is not a thenable comes back as it is, by design
export function promiseLikeToPromise<T>(
  value: PromiseLikeOrValue<T> | PromiseOrValue<T>,
): PromiseOrValue<T> {
  if (value instanceof Promise) {
    return value
  }
  if (isPromiseLike(value)) {
    // A function of its own creates the promise. With `new Promise` in this place, a call with a value without a then
    // method allocated 40 bytes and took 3.1 to 3.2 times as long in Node.js 22, although it creates no promise
    return thenableToPromise(value)
  }
  return value
}

function thenableToPromise<T>(thenable: PromiseLike<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    thenable.then(resolve, reject)
  })
}
