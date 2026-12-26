import { describe, it, expect } from 'vitest'
import { AbortError } from '@flemist/abort-controller-fast'
import { promiseToAbortSignal } from './promiseToAbortSignal'

describe('promiseToAbortSignal', () => {
  async function getReasonAfterSettle(
    promise: Promise<unknown>,
  ): Promise<unknown> {
    const signal = promiseToAbortSignal(promise)
    await promise.then(
      () => {},
      () => {},
    )
    expect(signal.aborted).toBe(true)
    return signal.reason
  }

  it('base', async () => {
    const reasonResolved = await getReasonAfterSettle(Promise.resolve(1))
    expect(reasonResolved).toBeInstanceOf(AbortError)
    expect(String(reasonResolved)).toBe(
      'AbortError: [promiseToAbortSignal] the promise has resolved',
    )

    const error = new Error('reason')
    expect(await getReasonAfterSettle(Promise.reject(error))).toBe(error)

    expect(await getReasonAfterSettle(Promise.reject('reason'))).toBe('reason')

    expect(
      await getReasonAfterSettle(Promise.reject(undefined)),
    ).toBeInstanceOf(AbortError)
  })

  it('stays not aborted while the promise is pending', async () => {
    const signal = promiseToAbortSignal(new Promise(() => {}))
    await new Promise(resolve => {
      setTimeout(resolve, 0)
    })
    expect(signal.aborted).toBe(false)
  })
})
