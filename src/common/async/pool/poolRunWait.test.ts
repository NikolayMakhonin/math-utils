import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import { priorityCreate } from '../priority/Priority'
import { ManualPromise } from '../promise/ManualPromise'
import { delay } from '../wait/delay'
import { Pool } from './Pool'
import { poolRunWait } from './poolRunWait'
import { PoolWrapper } from './PoolWrapper'

describe('poolRunWait', () => {
  it('runs func when the pool has count free slots', async () => {
    const pool = new Pool(3)
    pool.hold(3)
    const func = vi.fn(() => {
      expect(pool.heldCount).toBe(3)
      return 'result'
    })
    const result = poolRunWait({ pool, count: 2, func })
    expectTypeOf(result).toEqualTypeOf<Promise<string>>()
    pool.release(1)
    await delay(1)
    expect(func).toHaveBeenCalledTimes(0)
    pool.release(1)
    await expect(result).resolves.toBe('result')
    expect(func).toHaveBeenCalledTimes(1)
    expect(pool.heldCount).toBe(1)
  })

  it('the calls start by their priority, as many at the same time as the pool lets', async () => {
    const pool = new Pool(2)
    const started: number[] = []
    let runningCountMax = 0
    let runningCount = 0
    await Promise.all(
      [3, 1, 4, 2, 0].map(priority =>
        poolRunWait({
          pool,
          count: 1,
          priority: priorityCreate(priority),
          func: async () => {
            started.push(priority)
            runningCount++
            runningCountMax = Math.max(runningCountMax, runningCount)
            await delay(1)
            runningCount--
          },
        }),
      ),
    )
    expect(started).toEqual([0, 1, 2, 3, 4])
    expect(runningCountMax).toBe(2)
    expect(pool.heldCount).toBe(0)
  })

  it('gives an error of func by a promise, also without pool', async () => {
    const error = new Error('error')
    for (const pool of [undefined, null, new Pool(1)]) {
      const result = poolRunWait({
        pool,
        count: 1,
        func: () => {
          throw error
        },
      })
      await expect(result).rejects.toBe(error)
    }
  })

  it('an abort during the wait rejects, and func never runs', async () => {
    const pool = new Pool(1)
    pool.hold(1)
    const abortController = new AbortControllerFast()
    const func = vi.fn()
    const result = poolRunWait({
      pool,
      count: 1,
      func,
      abortSignal: abortController.signal,
    })
    await delay(1)
    abortController.abort('reason')
    await expect(result).rejects.toBe('reason')
    pool.release(1)
    await delay(1)
    expect(func).toHaveBeenCalledTimes(0)
    expect(pool.heldCount).toBe(0)
  })

  it('gives the result of func before a pool with a delayed release has released', async () => {
    const releaseStart = new ManualPromise()
    class PoolDelayed extends PoolWrapper {
      override async release(count: number) {
        await releaseStart.promise
        return super.release(count)
      }
    }
    const pool = new PoolDelayed(new Pool(1))
    await expect(
      poolRunWait({ pool, count: 1, func: () => 'result' }),
    ).resolves.toBe('result')
    expect(pool.heldCount).toBe(1)
    releaseStart.resolve()
    await delay(1)
    expect(pool.heldCount).toBe(0)
  })
})
