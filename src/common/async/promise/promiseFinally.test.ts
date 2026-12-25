import { describe, expect, it } from 'vitest'
import { promiseFinally } from './promiseFinally'

describe('promiseFinally', () => {
  it('base', async () => {
    const promise = Promise.resolve(1)
    expect(promiseFinally(promise, null)).toBe(promise)
    expect(promiseFinally(promise, undefined)).toBe(promise)

    let calls = 0
    function onFinally() {
      calls++
    }
    await expect(promiseFinally(Promise.resolve(1), onFinally)).resolves.toBe(1)
    expect(calls).toBe(1)
    const error = new Error('rejected')
    await expect(promiseFinally(Promise.reject(error), onFinally)).rejects.toBe(
      error,
    )
    expect(calls).toBe(2)
    const set = new Set([1])
    await expect(
      promiseFinally(Promise.resolve(1), () => set.delete(1)),
    ).resolves.toBe(1)
    expect(set.size).toBe(0)
  })

  it('waits for the promise that onFinally returns', async () => {
    const events: string[] = []
    function onFinally() {
      return new Promise<void>(resolve => {
        setTimeout(() => {
          events.push('onFinally')
          resolve()
        }, 1)
      })
    }
    await promiseFinally(Promise.resolve(1), onFinally).then(value => {
      events.push(`resolved ${value}`)
    })
    const error = new Error('rejected')
    await promiseFinally(Promise.reject(error), onFinally).then(
      null,
      (reason: unknown) => {
        events.push(`rejected with the error: ${reason === error}`)
      },
    )
    expect(events).toEqual([
      'onFinally',
      'resolved 1',
      'onFinally',
      'rejected with the error: true',
    ])
  })

  it('reads a thenable of onFinally as promise.finally does, also if its then method returns nothing', async () => {
    const thenable = {
      then(onFulfilled: () => void) {
        queueMicrotask(onFulfilled)
      },
    }
    await expect(
      promiseFinally(Promise.resolve(1), () => thenable),
    ).resolves.toBe(1)
    const error = new Error('rejected')
    await expect(
      promiseFinally(Promise.reject(error), () => thenable),
    ).rejects.toBe(error)
  })

  it('an error of onFinally replaces the result', async () => {
    const error = new Error('onFinally')
    await expect(
      promiseFinally(Promise.resolve(1), () => {
        throw error
      }),
    ).rejects.toBe(error)
    await expect(
      promiseFinally(Promise.reject(new Error('rejected')), () =>
        Promise.reject(error),
      ),
    ).rejects.toBe(error)
  })

  it('takes also an object that has a then method and no finally method', async () => {
    const promise = Promise.resolve(2)
    const thenable: PromiseLike<number> = {
      then: (onFulfilled, onRejected) => promise.then(onFulfilled, onRejected),
    }
    let calls = 0
    await expect(
      promiseFinally(thenable, () => {
        calls++
      }),
    ).resolves.toBe(2)
    expect(calls).toBe(1)
  })
})
