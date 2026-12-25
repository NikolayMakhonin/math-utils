import { describe, it, expect, expectTypeOf } from 'vitest'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import type { PromiseOrValue } from 'src/common/types/common'
import { withAbortSignal } from './withAbortSignal'
import { ManualPromise } from '../promise/ManualPromise'

describe('withAbortSignal', () => {
  it('base', async () => {
    expect(withAbortSignal({ func: () => 1, abortSignal: null })).toBe(1)
    const abortSignal = new AbortControllerFast().signal
    expect(withAbortSignal({ func: () => 2, abortSignal })).toBe(2)
    expect(
      await withAbortSignal({ func: () => Promise.resolve(3), abortSignal }),
    ).toBe(3)
  })

  it('onAbort runs when the signal aborts while func runs', async () => {
    const abortController = new AbortControllerFast()
    const reasons: unknown[] = []
    const end = new ManualPromise()
    const result = withAbortSignal({
      func: () => end.promise,
      abortSignal: abortController.signal,
      onAbort: reason => {
        reasons.push(reason)
      },
    })
    abortController.abort('reason')
    expect(reasons).toEqual(['reason'])
    end.resolve()
    await result
  })

  it('throws the reason of a signal that is aborted already, and calls neither func nor onAbort', () => {
    const abortController = new AbortControllerFast()
    abortController.abort(new Error('reason'))
    const calls: string[] = []
    expect(() =>
      withAbortSignal({
        func: () => {
          calls.push('func')
        },
        abortSignal: abortController.signal,
        onAbort: () => {
          calls.push('onAbort')
        },
      }),
    ).toThrow('reason')
    expect(calls).toEqual([])
  })

  it('gives the result of func also with onAbort but no signal, and if a signal aborts during func and there is no onAbort', async () => {
    const reasons: unknown[] = []
    expect(
      withAbortSignal({
        func: () => 1,
        abortSignal: null,
        onAbort: reason => {
          reasons.push(reason)
        },
      }),
    ).toBe(1)
    const abortController = new AbortControllerFast()
    const end = new ManualPromise<number>()
    const result = withAbortSignal({
      func: () => end.promise,
      abortSignal: abortController.signal,
    })
    abortController.abort('reason')
    end.resolve(2)
    expect(await result).toBe(2)
    expect(reasons).toEqual([])
  })

  it('an onAbort that two calls share at the same time runs once for each of them', async () => {
    const abortController = new AbortControllerFast()
    const abortSignal = abortController.signal
    const reasons: unknown[] = []
    function onAbort(reason: unknown) {
      reasons.push(reason)
    }
    const end = new ManualPromise<number>()
    const result1 = withAbortSignal({
      func: () => end.promise,
      abortSignal,
      onAbort,
    })
    const result2 = withAbortSignal({
      func: () => end.promise,
      abortSignal,
      onAbort,
    })
    abortController.abort('reason')
    expect(reasons).toEqual(['reason', 'reason'])
    end.resolve(3)
    expect(await result1).toBe(3)
    expect(await result2).toBe(3)
  })

  it('does not call onAbort for an abort after the end of func, also if func has thrown', async () => {
    const abortController = new AbortControllerFast()
    const abortSignal = abortController.signal
    const reasons: unknown[] = []
    function onAbort(reason: unknown) {
      reasons.push(reason)
    }
    expect(withAbortSignal({ func: () => 1, abortSignal, onAbort })).toBe(1)
    const error = new Error('thrown')
    expect(() =>
      withAbortSignal({
        func: () => {
          throw error
        },
        abortSignal,
        onAbort,
      }),
    ).toThrow(error)
    expect(
      await withAbortSignal({
        func: () => Promise.resolve(2),
        abortSignal,
        onAbort,
      }),
    ).toBe(2)
    abortController.abort('reason')
    expect(reasons).toEqual([])
  })

  it('reads a thenable as await does, also if its then method returns nothing', async () => {
    function thenable() {
      return {
        then(onFulfilled: (value: number) => void) {
          onFulfilled(3)
        },
      }
    }
    const result = withAbortSignal({
      func: thenable,
      abortSignal: new AbortControllerFast().signal,
      onAbort: () => {},
    })
    expect(result).toBeInstanceOf(Promise)
    expect(await result).toBe(3)
    const resultWithoutSignal = withAbortSignal({
      func: thenable,
      abortSignal: null,
    })
    expect(resultWithoutSignal).toBeInstanceOf(Promise)
    expect(await resultWithoutSignal).toBe(3)
  })

  it('types a call by what func returns, also with an explicit type argument', () => {
    const abortSignal = null
    function promiseOrValue(): PromiseOrValue<number> {
      return 1
    }
    expectTypeOf(
      withAbortSignal({ func: () => 1, abortSignal }),
    ).toEqualTypeOf<number>()
    expectTypeOf(
      withAbortSignal({ func: () => Promise.resolve(1), abortSignal }),
    ).toEqualTypeOf<Promise<number>>()
    expectTypeOf(
      withAbortSignal({ func: promiseOrValue, abortSignal }),
    ).toEqualTypeOf<PromiseOrValue<number>>()
    expectTypeOf(
      withAbortSignal<Promise<number>>({
        func: () => Promise.resolve(1),
        abortSignal,
      }),
    ).toEqualTypeOf<Promise<number>>()
  })
})
