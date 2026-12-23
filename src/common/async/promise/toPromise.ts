import type { PromiseLikeOrValue } from 'src/common/types/common'
import { isPromiseLike } from './isPromiseLike'
import { promiseLikeToPromise } from './promiseLikeToPromise'

/** Like Promise.resolve, but calls the then of an object or a function with a then method at once */
export function toPromise<T>(value: PromiseLikeOrValue<T>): Promise<T> {
  // Without this check, a promise took 7.7 to 8.0 times as long, while with it an object with a then method takes 3 to 4%
  // longer
  if (value instanceof Promise) {
    return value
  }
  return isPromiseLike(value)
    ? promiseLikeToPromise(value)
    : Promise.resolve(value)
}
