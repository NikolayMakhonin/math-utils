import { describe, it, expect } from 'vitest'
import { AbortError } from '@flemist/abort-controller-fast'
import { TimeoutError } from 'src/common/async/timeout/TimeoutError'
import { deserializeError, serializeError } from './helpers'
import { ErrorSerializedType, WorkerError, WorkerErrorType } from './types'

describe('deserializeError', () => {
  it('restores the properties of an error', () => {
    const error: any = new Error('msg')
    error.code = 5
    const result = deserializeError(serializeError(error))
    expect(result).toBeInstanceOf(Error)
    expect(result.message).toBe('msg')
    expect(result.code).toBe(5)
    expect(result.stack).toBe(error.stack)
  })

  it('__proto__ in props does not change the prototype of the error', () => {
    const result = deserializeError({
      type: ErrorSerializedType.generic,
      error: new Error('msg'),
      props: JSON.parse(
        '{"__proto__": {"polluted": 1, "message": "fake"}, "code": 5}',
      ),
    })
    expect(Object.getPrototypeOf(result)).toBe(Error.prototype)
    expect(result).toBeInstanceOf(Error)
    expect(result.polluted).toBeUndefined()
    expect(result.message).toBe('msg')
    expect(result.code).toBe(5)
    expect(({} as any).polluted).toBeUndefined()
  })

  it('restores the message of an error that a structured clone turns into a plain object', () => {
    // An error as Node.js passes it from a worker thread: an object with the prototype
    // of an error, whose message is not enumerable
    const error = Object.create(Error.prototype, {
      message: { value: 'msg', writable: true, configurable: true },
    })
    const result = deserializeError(structuredClone(serializeError(error)))
    expect(result).toBeInstanceOf(Error)
    expect(result.message).toBe('msg')
  })
})

describe('serializeError', () => {
  it('a TypeError, an AbortError, a TimeoutError, and a WorkerError keep their class across a structured clone', () => {
    function test(error: Error) {
      const result = deserializeError(structuredClone(serializeError(error)))
      expect(Object.getPrototypeOf(result)).toBe(Object.getPrototypeOf(error))
      expect(String(result)).toBe(String(error))
      expect(result.stack).toBe(error.stack)
      expect(result).not.toHaveProperty('cause')
    }
    test(new TypeError('msg'))
    test(new AbortError('msg'))
    test(new TimeoutError('msg'))
    test(new WorkerError(WorkerErrorType.closed, 'msg'))
  })

  it('the cause of an error crosses a structured clone with its own properties', () => {
    function test(error: Error) {
      const cause: any = new RangeError('the reason', { cause: 'text' })
      cause.code = 5
      error.cause = cause
      const data = serializeError(error)
      // The cause has a field of its own. In props, JSON would lose its message
      expect(data.props).not.toHaveProperty('cause')
      const result = deserializeError(structuredClone(data))
      expect(result.cause).toBeInstanceOf(Error)
      expect(result.cause.name).toBe('RangeError')
      expect(result.cause.message).toBe('the reason')
      expect(result.cause.code).toBe(5)
      expect(result.cause.cause).toBe('text')
    }
    test(new Error('msg'))
    test(new AbortError('msg'))
    test(new TimeoutError('msg'))
    test(new WorkerError(WorkerErrorType.closed, 'msg'))
  })

  it('the errors of an AggregateError cross a structured clone with their causes and own properties', () => {
    const cause = new Error('the reason of both')
    const errors: any[] = [
      new RangeError('first', { cause }),
      new Error('second', { cause }),
    ]
    errors[0].code = 5
    const error = new AggregateError([...errors, 'text', null], 'msg')
    const result = deserializeError(structuredClone(serializeError(error)))
    expect(result).toBeInstanceOf(AggregateError)
    expect(result.message).toBe('msg')
    expect(result.errors).toHaveLength(4)
    for (let i = 0; i < errors.length; i++) {
      expect(result.errors[i].name).toBe(errors[i].name)
      expect(result.errors[i].message).toBe(errors[i].message)
      expect(result.errors[i].code).toBe(errors[i].code)
      expect(result.errors[i].cause.message).toBe('the reason of both')
    }
    expect(result.errors[2]).toBe('text')
    expect(result.errors[3]).toBe(null)
  })

  it('an error that leads back to itself, by its cause or by the errors of its cause, crosses a structured clone', () => {
    const error = new Error('msg')
    for (const cause of [
      new Error('the reason', { cause: error }),
      new AggregateError([error], 'the reason'),
    ]) {
      error.cause = cause
      const result = deserializeError(structuredClone(serializeError(error)))
      expect(result.message).toBe('msg')
      expect(result.cause.message).toBe('the reason')
    }
  })

  it('an error crosses a structured clone without its properties that the clone cannot take', () => {
    const error: any = new Error('msg')
    error.code = 5
    error.callback = () => {}
    const result = deserializeError(structuredClone(serializeError(error)))
    expect(result).toBeInstanceOf(Error)
    expect(result.message).toBe('msg')
    expect(result.code).toBe(5)
    expect(result.callback).toBeUndefined()
  })

  it('an error whose cause a structured clone cannot take crosses as an error built from its props', () => {
    const error: any = new Error('msg', { cause: () => {} })
    error.code = 5
    const result = deserializeError(structuredClone(serializeError(error)))
    expect(result).toBeInstanceOf(Error)
    expect(result.message).toBe('msg')
    expect(result.code).toBe(5)
    expect(result.stack).toBe(error.stack)
    // The cause crosses as its text, like a thrown value that the clone cannot take
    expect(result.cause).toBe(String(error.cause))
  })

  it('a thrown value that is no error crosses as it is', () => {
    const result = deserializeError(structuredClone(serializeError({ a: 1 })))
    expect(result).toEqual({ a: 1 })
  })

  it('a thrown value that a structured clone cannot take crosses as its text', () => {
    function thrown() {}
    const result = deserializeError(structuredClone(serializeError(thrown)))
    expect(result).toBe(String(thrown))
  })
})
