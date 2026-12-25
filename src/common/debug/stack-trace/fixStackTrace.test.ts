import { describe, it, expect } from 'vitest'
import { fixStackTrace } from './fixStackTrace'

describe('fixStackTrace', () => {
  function catchError(func: () => void): unknown {
    try {
      func()
    } catch (error) {
      return error
    }
    throw new Error('[test][catchError] the function did not throw')
  }

  // This function must not return the result of the call. Safari drops the frame of a function that does so (a tail
  // call), and the tests look for this frame
  function callerOfFixedFunc(value: unknown) {
    fixStackTrace(() => {
      throw value
    })()
  }

  it('if func throws a value that is no error, throws an Error whose cause is this value', () => {
    const value = { code: 5 }
    const error = catchError(() => {
      callerOfFixedFunc(value)
    })
    expect(error).toBeInstanceOf(Error)
    expect(error).toHaveProperty('cause', value)
  })

  it('appends the stack of the call to the stack of a thrown error', () => {
    const error = new Error('x')
    const stackOrig = error.stack!
    expect(
      catchError(() => {
        callerOfFixedFunc(error)
      }),
    ).toBe(error)
    const stack = error.stack!
    expect(stack.startsWith(stackOrig)).toBe(true)
    expect(stack.substring(stackOrig.length)).toContain('callerOfFixedFunc')
  })

  it('a thrown error that has no stack gets only the stack of the call', () => {
    const error = new Error('x')
    error.stack = undefined
    expect(
      catchError(() => {
        callerOfFixedFunc(error)
      }),
    ).toBe(error)
    expect(error.stack).toContain('callerOfFixedFunc')
    expect(error.stack).not.toMatch(/^undefined/u)
  })
})
