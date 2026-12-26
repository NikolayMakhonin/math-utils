import { describe, expect, it } from 'vitest'
import { PoolHoldError } from './PoolHoldError'

describe('PoolHoldError', () => {
  it('base', () => {
    const error = new PoolHoldError(2)
    expect(error).toBeInstanceOf(PoolHoldError)
    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('PoolHoldError')
    expect(error.message).toBe('[PoolHoldError] hold(2) failed')
    expect(error.count).toBe(2)
  })
})
