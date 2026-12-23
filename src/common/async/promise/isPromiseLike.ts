/** The check that await makes for a thenable: an object or a function whose then is a function */
/* eslint-disable @typescript-eslint/no-explicit-any -- A caller can narrow a union of a promise and another type, such
   as IAbortSignalFast | PromiseLike<any>, by this guard, and tsc rejects both narrower predicates: PromiseLike<unknown>
   leaves the promise in the false branch, and a parameter T | PromiseLike<T> refuses such a union */
export function isPromiseLike(value: unknown): value is PromiseLike<any> {
  if (value == null) {
    return false
  }
  // TypeScript reads then of a value exclusively after the check 'then' in value. The casts spare that check, which
  // would look the property up a second time at every call
  if (typeof value === 'object') {
    return typeof (value as { then?: unknown }).then === 'function'
  }
  // A branch of its own, because one condition typeof value === 'object' || typeof value === 'function' made objects
  // take 51 to 56% longer
  return (
    typeof value === 'function' &&
    typeof (value as { then?: unknown }).then === 'function'
  )
}
/* eslint-enable @typescript-eslint/no-explicit-any */
