import { getStackTrace } from './getStackTrace'

/**
 * Returns a function that calls func and adds the stack trace of this call to an error that func throws. So the error
 * also shows where the call came from, even if it was created somewhere else.
 * If func throws a value that is not an Error, the call throws an Error whose cause is this value.
 * If func returns a promise that rejects, its error stays as it is.
 * Every call takes a stack trace, also one that throws nothing, so this costs time in code that runs often
 */
export function fixStackTrace<This, Args extends unknown[], Return>(
  func: (this: This, ...args: Args) => Return,
): (this: This, ...args: Args) => Return {
  return function callWithStackTrace(this: This, ...args: Args): Return {
    const stack = getStackTrace()
    try {
      return func.apply(this, args)
    } catch (error) {
      // A thrown value other than an error has no stack to extend
      const errorWithStack =
        error instanceof Error
          ? error
          : new Error(String(error), { cause: error })
      errorWithStack.stack = errorWithStack.stack
        ? `${errorWithStack.stack}\n${stack}`
        : stack
      throw errorWithStack
    }
  }
}
