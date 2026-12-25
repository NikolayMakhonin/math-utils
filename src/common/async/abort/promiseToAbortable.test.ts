import { describe, it, expect } from 'vitest'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { promiseToAbortable } from './promiseToAbortable'
import { ManualPromise } from '../promise/ManualPromise'
import { AbortSignalMock } from 'src/common/test/AbortSignalMock'

describe('promiseToAbortable', () => {
  it('base', async () => {
    const promise = Promise.resolve(1)
    expect(promiseToAbortable(null, promise)).toBe(promise)
    expect(
      await promiseToAbortable(new AbortControllerFast().signal, promise),
    ).toBe(1)
    const abortController = new AbortControllerFast()
    abortController.abort('reason')
    await expect(
      promiseToAbortable(abortController.signal, promise),
    ).rejects.toBe('reason')
  })

  it('rejects with the reason of the abort or with the error of the promise, whichever comes first', async () => {
    const abortController1 = new AbortControllerFast()
    const promise1 = new ManualPromise()
    const result1 = promiseToAbortable(
      abortController1.signal,
      promise1.promise,
    )
    abortController1.abort('reason')
    promise1.reject(new Error('error'))
    await expect(result1).rejects.toBe('reason')

    const abortController2 = new AbortControllerFast()
    const promise2 = new ManualPromise()
    const result2 = promiseToAbortable(
      abortController2.signal,
      promise2.promise,
    )
    promise2.reject(new Error('error'))
    await expect(result2).rejects.toThrow('error')
    abortController2.abort('reason')
  })

  it('if the signal is aborted before the call, a later rejection of the promise is no unhandled rejection', async () => {
    const abortController = new AbortControllerFast()
    abortController.abort('reason')
    const promise = new ManualPromise()
    await expect(
      promiseToAbortable(abortController.signal, promise.promise),
    ).rejects.toBe('reason')
    // Vitest fails the run on a rejection that no handler takes
    promise.reject(new Error('error'))
    await new Promise(resolve => {
      setTimeout(resolve, 0)
    })
  })

  it('leaves no subscription on the signal when the promise settles', async () => {
    const signal = new AbortSignalMock()
    expect(await promiseToAbortable(signal, Promise.resolve(1))).toBe(1)
    expect(signal.subscriptionCount).toBe(0)
    const error = new Error('error')
    await expect(
      promiseToAbortable(signal, Promise.reject(error)),
    ).rejects.toBe(error)
    expect(signal.subscriptionCount).toBe(0)
    // The then method of this promise calls back before it returns, as the one of a subclass of Promise can
    const promiseCallingBack = Object.defineProperty(
      Promise.resolve(2),
      'then',
      {
        value: (onFulfilled: (value: number) => void) => {
          onFulfilled(2)
        },
      },
    )
    expect(await promiseToAbortable(signal, promiseCallingBack)).toBe(2)
    expect(signal.subscriptionCount).toBe(0)
  })
})
