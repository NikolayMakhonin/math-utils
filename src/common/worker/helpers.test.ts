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
  it('an AbortError, a TimeoutError, and a WorkerError keep their class across a structured clone', () => {
    function test(error: Error) {
      const result = deserializeError(structuredClone(serializeError(error)))
      expect(Object.getPrototypeOf(result)).toBe(Object.getPrototypeOf(error))
      expect(String(result)).toBe(String(error))
      expect(result.stack).toBe(error.stack)
    }
    test(new AbortError('msg'))
    test(new TimeoutError('msg'))
    test(new WorkerError(WorkerErrorType.closed, 'msg'))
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
  })

  it('a thrown value that a structured clone cannot take crosses as its text', () => {
    function thrown() {}
    const result = deserializeError(structuredClone(serializeError(thrown)))
    expect(result).toBe(String(thrown))
  })
})
