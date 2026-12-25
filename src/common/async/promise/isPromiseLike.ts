/** Whether await would wait for `value`. It does so for an object or a function that has a method named `then` */
/* eslint-disable @typescript-eslint/no-explicit-any -- By this guard, a caller can narrow a union of a promise and
   another type, such as IAbortSignalFast | PromiseLike<any>. The two forms without the type `any` cannot do this. With
   the predicate PromiseLike<unknown>, the promise stays in the type where the guard gives false. With a parameter of the
   type T | PromiseLike<T>, the call refuses such a union */
export function isPromiseLike(value: unknown): value is PromiseLike<any> {
  if (value == null) {
    return false
  }
  // The casts are needed, because TypeScript refuses `value.then` for a value of the type object. It would accept it
  // after the check `'then' in value`, but this check would look the property up a second time at every call
  if (typeof value === 'object') {
    return typeof (value as { then?: unknown }).then === 'function'
  }
  // Functions have a branch of their own, because with the single condition
  // `typeof value === 'object' || typeof value === 'function'`, a call with an object took 51 to 56% longer
  return (
    typeof value === 'function' &&
    typeof (value as { then?: unknown }).then === 'function'
  )
}
/* eslint-enable @typescript-eslint/no-explicit-any */
