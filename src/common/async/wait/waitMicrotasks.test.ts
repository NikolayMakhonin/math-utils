import { afterEach, describe, expect, it, vi } from 'vitest'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { waitMicrotasks } from './waitMicrotasks'
import { AbortSignalMock } from 'src/common/test/AbortSignalMock'

describe('waitMicrotasks', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('resolves after the queued microtasks and those that they add', async () => {
    let leavesCount = 0
    function addMicrotasksTree(levels: number, countPerLevel: number) {
      if (levels === 0) {
        leavesCount++
        return
      }
      for (let i = 0; i < countPerLevel; i++) {
        queueMicrotask(() => {
          addMicrotasksTree(levels - 1, countPerLevel)
        })
      }
    }
    for (let i = 0; i < 5; i++) {
      leavesCount = 0
      addMicrotasksTree(i, i)
      await waitMicrotasks()
      expect(leavesCount).toBe(i ** i)
    }
  })

  it('resolves waits that run at once in their order, each after the microtasks of the one before', async () => {
    async function checkOrder() {
      const order: number[] = []
      await Promise.all(
        [1, 2, 3].map(async o => {
          await waitMicrotasks()
          order.push(o)
          await Promise.resolve()
          await Promise.resolve()
          order.push(o)
        }),
      )
      expect(order).toEqual([1, 1, 2, 2, 3, 3])
    }

    await checkOrder()
    // Browsers have no setImmediate, so there both checks run the same code
    vi.stubGlobal('setImmediate', undefined)
    await checkOrder()
  })

  it('unsubscribes from the abort signal after the wait', async () => {
    const abortSignal = new AbortSignalMock()
    await waitMicrotasks(abortSignal)
    await waitMicrotasks(abortSignal)
    expect(abortSignal.subscriptionCount).toBe(0)
  })

  it('rejects with the reason of an abort before the wait ends', async () => {
    const abortController = new AbortControllerFast()
    const result = waitMicrotasks(abortController.signal)
    abortController.abort('reason')
    await expect(result).rejects.toBe('reason')
    await expect(waitMicrotasks(abortController.signal)).rejects.toBe('reason')
  })

  it('settles as a promise that settles before the wait ends, and resolves while the promise is pending', async () => {
    const order: string[] = []
    await Promise.all([
      waitMicrotasks().then(() => order.push('wait')),
      waitMicrotasks(Promise.resolve()).then(() => order.push('promise')),
    ])
    expect(order).toEqual(['promise', 'wait'])

    const reason = new Error('reason')
    await expect(waitMicrotasks(Promise.reject(reason))).rejects.toBe(reason)

    await expect(waitMicrotasks(new Promise(() => {}))).resolves.toBeUndefined()
  })
})
