import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { describe, expect, it, vi } from 'vitest'
import { type IPool, Pool } from './Pool'
import { poolRunBase, type PoolRunFuncArgs } from './poolRunBase'

describe('poolRunBase', () => {
  const error = new Error('error')
  const { signal } = new AbortControllerFast()

  it('without pool, runs func at once and holds nothing', async () => {
    const init = vi.fn(() => 2)
    const func = vi.fn((_: PoolRunFuncArgs) => 'result')
    expect(poolRunBase({ func, init })).toBe('result')
    expect(poolRunBase({ pool: null, func, init, abortSignal: signal })).toBe(
      'result',
    )
    expect(init).toHaveBeenCalledTimes(0)
    expect(func.mock.calls).toEqual([
      [{ holdPool: null, abortSignal: null, release: null }],
      [{ holdPool: null, abortSignal: signal, release: null }],
    ])

    await expect(
      poolRunBase({ func: () => Promise.reject(error), init }),
    ).rejects.toBe(error)
    expect(() =>
      poolRunBase({
        func: () => {
          throw error
        },
        init,
      }),
    ).toThrow(error)
  })

  it('holds the slots of init while func runs', async () => {
    const funcs = {
      value: () => 'result',
      promise: () => Promise.resolve('result'),
      throw: () => {
        throw error
      },
      reject: () => Promise.reject(error),
    }
    for (const func of Object.values(funcs)) {
      for (const isInitAsync of [false, true]) {
        const pool = new Pool(3)
        pool.hold(1)
        const heldCounts: number[] = []
        const [result] = await Promise.allSettled([
          (async () =>
            poolRunBase({
              pool,
              init: () => {
                pool.hold(2)
                return isInitAsync ? Promise.resolve(2) : 2
              },
              func: ({ holdPool, abortSignal }) => {
                heldCounts.push(pool.heldCount)
                expect(holdPool!.heldCountMax).toBe(2)
                expect(holdPool!.heldCount).toBe(0)
                expect(abortSignal).toBe(signal)
                return func()
              },
              abortSignal: signal,
            }))(),
        ])
        expect(heldCounts).toEqual([3])
        expect(pool.heldCount).toBe(1)
        expect(result).toEqual(
          func === funcs.value || func === funcs.promise
            ? { status: 'fulfilled', value: 'result' }
            : { status: 'rejected', reason: error },
        )
      }
    }
  })

  it('returns no promise when neither init nor func gives one', () => {
    const pool = new Pool(1)
    function init() {
      pool.hold(1)
      return 1
    }
    expect(poolRunBase({ pool, init, func: () => 'result' })).toBe('result')
    expect(pool.heldCount).toBe(0)
    expect(() =>
      poolRunBase({
        pool,
        init,
        func: () => {
          throw error
        },
      }),
    ).toThrow(error)
    expect(pool.heldCount).toBe(0)
  })

  it('a failed init runs no func and releases nothing', async () => {
    const pool = new Pool(2)
    pool.hold(1)
    const func = vi.fn(() => 'result')
    expect(() =>
      poolRunBase({
        pool,
        init: () => {
          throw error
        },
        func,
      }),
    ).toThrow(error)
    await expect(
      poolRunBase({ pool, init: () => Promise.reject(error), func }),
    ).rejects.toBe(error)
    expect(func).toHaveBeenCalledTimes(0)
    expect(pool.heldCount).toBe(1)
  })

  it('release gives back slots before func ends, but never those of other calls', () => {
    const pool = new Pool(5)
    // Two slots of another call
    pool.hold(2)
    function test(func: (release: IPool['release']) => void) {
      const result = poolRunBase({
        pool,
        init: () => {
          pool.hold(3)
          return 3
        },
        func: args => {
          func(args.release!)
        },
      })
      expect(result).toBeUndefined()
      expect(pool.heldCount).toBe(2)
    }

    let releaseKept!: IPool['release']
    test(release => {
      releaseKept = release
      expect(release(1)).toBe(1)
      expect(pool.heldCount).toBe(4)
      expect(() => release(3)).toThrow(
        '[Pool][release] count (3) > releaseAvailable (2)',
      )
      expect(pool.heldCount).toBe(4)
    })
    expect(() => releaseKept(1)).toThrow(
      '[Pool][release] count (1) > releaseAvailable (0)',
    )
    test(release => {
      expect(release(4, true)).toBe(3)
      expect(pool.heldCount).toBe(2)
    })
  })
})
