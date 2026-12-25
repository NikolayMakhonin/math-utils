import type { PromiseLikeOrValue } from 'src/common/types/common'
import { isPromiseLike } from './isPromiseLike'
import { promiseLikeToPromise } from './promiseLikeToPromise'

/**
 * Like Promise.resolve, so it gives back a native promise as it is. But if another object or function has a then
 * method, it calls this method before it returns, while Promise.resolve calls it later
 */
export function toPromise<T>(value: PromiseLikeOrValue<T>): Promise<T> {
  // Without this check, a call with a promise took 7.7 to 8.0 times as long. The check makes a call with another object
  // that has a then method 3 to 4% longer
  if (value instanceof Promise) {
    return value
  }
  return isPromiseLike(value)
    ? promiseLikeToPromise(value)
    : Promise.resolve(value)
}
