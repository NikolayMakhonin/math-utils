import { describe, expect, it } from 'vitest'
import { TimeoutError } from './TimeoutError'

describe('TimeoutError', () => {
  it('base', () => {
    const cause = new Error('cause')
    const error = new TimeoutError('text', { cause })
    expect(error).toBeInstanceOf(TimeoutError)
    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe('text')
    expect(error.cause).toBe(cause)
    expect(String(error)).toBe('TimeoutError: text')
  })
})
