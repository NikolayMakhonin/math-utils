import type { PromiseLikeOrValue } from 'src/common/types/common'
import { isPromiseLike } from './isPromiseLike'
import { promiseLikeToPromise } from './promiseLikeToPromise'

/**
 * Like Promise.resolve, so it gives back a native promise as it is. But if another object or function has a then
 * method, it calls this method before it returns, while Promise.resolve calls it later
 */
export function toPromise<T>(value: PromiseLikeOrValue<T>): Promise<T> {
  // Without this check, a call with a promise took 1.4 to 1.5 times as long in Node.js 22
  if (value instanceof Promise) {
    return value
  }
  return isPromiseLike(value)
    ? promiseLikeToPromise(value)
    : Promise.resolve(value)
}
