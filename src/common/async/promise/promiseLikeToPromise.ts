import type {
  PromiseLikeOrValue,
  PromiseOrValue,
} from 'src/common/types/common'
import { isPromiseLike } from './isPromiseLike'

/**
 * Like Promise.resolve for an object or a function with a then method, but calls its then at once, returns a promise
 * as it is, and returns any other value as it is, without a promise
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
    // With the promise and its executor created here, every call allocated 40 bytes and took 24 to 29% longer on a value
    // that is not a thenable, which creates no promise
    return thenableToPromise(value)
  }
  return value
}

function thenableToPromise<T>(thenable: PromiseLike<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    thenable.then(resolve, reject)
  })
}
