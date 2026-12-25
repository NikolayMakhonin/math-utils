import { describe, it, expect } from 'vitest'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { AbortSignalMock } from 'src/common/test/AbortSignalMock'
import { abortSignalToPromise } from './abortSignalToPromise'

describe('abortSignalToPromise', () => {
  // An abort settles the promise within microtasks. So a promise that is still pending after a macrotask has got no
  // abort
  async function isPending(promise: Promise<unknown>): Promise<boolean> {
    const pending = Symbol('pending')
    const macrotask = new Promise(resolve => {
      setTimeout(resolve, 0, pending)
    })
    return (await Promise.race([promise, macrotask])) === pending
  }

  it('base', async () => {
    const reason = new Error('reason')

    const abortController = new AbortControllerFast()
    const promise = abortSignalToPromise(abortController.signal)
    expect(await isPending(promise)).toBe(true)
    abortController.abort(reason)
    await expect(promise).rejects.toBe(reason)

    const abortControllerAborted = new AbortControllerFast()
    abortControllerAborted.abort(reason)
    await expect(
      abortSignalToPromise(abortControllerAborted.signal),
    ).rejects.toBe(reason)

    const abortControllerDontThrow = new AbortControllerFast()
    const promiseDontThrow = abortSignalToPromise(
      abortControllerDontThrow.signal,
      { dontThrow: true },
    )
    abortControllerDontThrow.abort(reason)
    await expect(promiseDontThrow).resolves.toBeUndefined()
  })

  it('stays pending without a signal, and with a signal that never aborts, on which its subscription stays', async () => {
    expect(await isPending(abortSignalToPromise(null))).toBe(true)
    expect(await isPending(abortSignalToPromise(undefined))).toBe(true)

    const abortSignal = new AbortSignalMock()
    expect(await isPending(abortSignalToPromise(abortSignal))).toBe(true)
    expect(abortSignal.subscriptionCount).toBe(1)
  })
})
