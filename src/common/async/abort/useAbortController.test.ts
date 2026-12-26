import { describe, expect, expectTypeOf, it } from 'vitest'
import {
  AbortError,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'
import type { PromiseOrValue } from 'src/common/types/common'
import { ManualPromise } from '../promise/ManualPromise'
import { useAbortController } from './useAbortController'

describe('useAbortController', () => {
  it('base', () => {
    const signals: IAbortSignalFast[] = []
    function func(abortSignal: IAbortSignalFast) {
      signals.push(abortSignal)
      return abortSignal.aborted
    }
    expect(useAbortController(func)).toBe(false)
    expect(signals[0].aborted).toBe(true)
    expect(signals[0].reason).toBeInstanceOf(AbortError)
    expect(String(signals[0].reason)).toBe(
      'AbortError: [useAbortController] func has ended',
    )
    expect(useAbortController(func)).toBe(false)
    expect(signals[1]).not.toBe(signals[0])
  })

  it('aborts the signal once the promise of func settles', async () => {
    const signals: IAbortSignalFast[] = []
    const end = new ManualPromise<number>()
    const result = useAbortController(abortSignal => {
      signals.push(abortSignal)
      return end.promise
    })
    expect(result).toBeInstanceOf(Promise)
    expect(signals[0].aborted).toBe(false)
    end.resolve(2)
    expect(await result).toBe(2)
    expect(signals[0].aborted).toBe(true)

    const error = new Error('rejected')
    await expect(
      useAbortController(abortSignal => {
        signals.push(abortSignal)
        return Promise.reject(error)
      }),
    ).rejects.toBe(error)
    expect(signals[1].aborted).toBe(true)
  })

  it('aborts the signal when func throws, and throws the error', () => {
    const signals: IAbortSignalFast[] = []
    const error = new Error('thrown')
    expect(() =>
      useAbortController(abortSignal => {
        signals.push(abortSignal)
        throw error
      }),
    ).toThrow(error)
    expect(signals[0].aborted).toBe(true)
  })

  it('reads a thenable as await does, also if its then method returns nothing', async () => {
    const result = useAbortController<unknown>(() => ({
      then(onFulfilled: (value: number) => void) {
        onFulfilled(3)
      },
    }))
    expect(result).toBeInstanceOf(Promise)
    expect(await result).toBe(3)
  })

  it('types a call by what func returns', () => {
    function promiseOrValue(): PromiseOrValue<number> {
      return 1
    }
    expectTypeOf(useAbortController(() => Promise.resolve(1))).toEqualTypeOf<
      Promise<number>
    >()
    expectTypeOf(useAbortController(promiseOrValue)).toEqualTypeOf<
      PromiseOrValue<number>
    >()
  })
})
