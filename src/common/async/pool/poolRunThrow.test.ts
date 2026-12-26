import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import type { PromiseOrValue } from 'src/common/types/common'
import { Pool } from './Pool'
import { PoolHoldError } from './PoolHoldError'
import { poolRunThrow } from './poolRunThrow'

describe('poolRunThrow', () => {
  it('holds count slots while func runs, and returns no promise when func returns none', async () => {
    const pool = new Pool(3)
    pool.hold(1)
    function func() {
      expect(pool.heldCount).toBe(3)
      return 'result'
    }
    expect(poolRunThrow({ pool, count: 2, func })).toBe('result')
    expect(pool.heldCount).toBe(1)
    await expect(
      poolRunThrow({ pool, count: 2, func: () => Promise.resolve(func()) }),
    ).resolves.toBe('result')
    expect(pool.heldCount).toBe(1)
  })

  it('throws PoolHoldError at once when count slots are not free', () => {
    const pool = new Pool(2)
    pool.hold(1)
    const func = vi.fn()
    expect(() => poolRunThrow({ pool, count: 2, func })).toThrow(
      new PoolHoldError(2),
    )
    expect(func).toHaveBeenCalledTimes(0)
    expect(pool.heldCount).toBe(1)
  })

  it('types a call by what func returns', () => {
    function promiseOrValue(): PromiseOrValue<number> {
      return 1
    }
    const thenable = {
      then(resolve: (value: number) => void) {
        resolve(1)
      },
    }
    expectTypeOf(poolRunThrow({ count: 1, func: () => 1 })).toEqualTypeOf<
      PromiseOrValue<number>
    >()
    expectTypeOf(
      poolRunThrow({ count: 1, func: () => Promise.resolve(1) }),
    ).toEqualTypeOf<Promise<number>>()
    expectTypeOf(
      poolRunThrow({ count: 1, func: promiseOrValue }),
    ).toEqualTypeOf<PromiseOrValue<number>>()
    // @ts-expect-error -- The call gives a promise, so no type may say that it gives the thenable
    expect(poolRunThrow({ count: 1, func: () => thenable })).toBeInstanceOf(
      Promise,
    )
  })
})
