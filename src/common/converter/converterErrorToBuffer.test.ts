import { AbortError } from '@flemist/abort-controller-fast'
import { describe, it, expect } from 'vitest'
import { TimeoutError } from 'src/common/async/timeout/TimeoutError'
import { converterErrorToBuffer } from './converterErrorToBuffer'

type ErrorWithCode = Error & { code?: number }

describe('converterErrorToBuffer', () => {
  function convert<T>(thrown: T): T {
    return converterErrorToBuffer.from(converterErrorToBuffer.to(thrown)) as T
  }

  function checkError(actual: ErrorWithCode, expected: ErrorWithCode) {
    expect(actual).toBeInstanceOf(Error)
    expect(actual.name).toBe(expected.name)
    expect(actual.message).toBe(expected.message)
    expect(actual.stack).toBe(expected.stack)
    expect(actual.code).toBe(expected.code)
  }

  it('an error comes back with the same name, message, stack, cause, and own properties', () => {
    const cause: ErrorWithCode = new RangeError('the reason')
    cause.code = 1
    const error: ErrorWithCode = new TypeError('msg', { cause })
    error.code = 2

    const result = convert(error)
    checkError(result, error)
    checkError(result.cause as ErrorWithCode, cause)
  })

  it('an AbortError, a TimeoutError, and an AggregateError with its errors keep their class', () => {
    expect(convert(new AbortError('msg'))).toBeInstanceOf(AbortError)
    expect(convert(new TimeoutError('msg'))).toBeInstanceOf(TimeoutError)

    const errorInside: ErrorWithCode = new Error('inside')
    errorInside.code = 1
    const result = convert(new AggregateError([errorInside, 'text'], 'msg'))
    expect(result).toBeInstanceOf(AggregateError)
    expect(result.message).toBe('msg')
    expect(result.errors).toHaveLength(2)
    checkError(result.errors[0] as ErrorWithCode, errorInside)
    expect(result.errors[1]).toBe('text')
  })

  it('a thrown value that is no error comes back as it was', () => {
    for (const thrown of [undefined, null, 0, '', 'text', { a: [1] }]) {
      expect(convert(thrown)).toEqual(thrown)
    }
  })

  it('a cause that leads back to its error is left out', () => {
    const error = new Error('msg')
    const cause = new Error('the reason')
    error.cause = cause
    cause.cause = error
    const result = convert(error)
    expect(result.cause).toHaveProperty('message', 'the reason')
    expect(result.cause).not.toHaveProperty('cause')
  })

  it('the bytes are JSON that holds every property once, also those of a cause', () => {
    const cause: ErrorWithCode = new Error('the reason')
    cause.code = 1
    const error: ErrorWithCode = new Error('msg', { cause })
    error.code = 2
    const bytes = converterErrorToBuffer.to(error)
    expect(JSON.parse(new TextDecoder().decode(bytes))).toEqual({
      type: 'generic',
      props: { code: 2, name: 'Error', message: 'msg', stack: error.stack },
      cause: {
        type: 'generic',
        props: {
          code: 1,
          name: 'Error',
          message: 'the reason',
          stack: cause.stack,
        },
      },
    })
  })

  it('errors', () => {
    const { to, from } = converterErrorToBuffer
    const cyclic: { self?: unknown } = {}
    cyclic.self = cyclic
    for (const value of [1n, cyclic]) {
      expect(() => to(value)).toThrow(TypeError)
      const error: Error & { data?: unknown } = new Error('msg')
      error.data = value
      expect(() => to(error)).toThrow(TypeError)
    }

    const bytesNoJson = new TextEncoder().encode('Error: msg\n    at ...')
    expect(() => {
      from(bytesNoJson)
    }).toThrow(SyntaxError)
  })
})
