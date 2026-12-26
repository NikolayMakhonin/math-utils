import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { describe, expect, it } from 'vitest'
import { AbortSignalMock } from 'src/common/test/AbortSignalMock'
import { priorityCreate } from '../priority/Priority'
import { delay } from '../wait/delay'
import { Pool, poolWait } from './Pool'

describe('Pool', () => {
  /** Checks the numbers of the pool, and that a hold of 0 to 4 slots does what canHold says */
  function test(
    pool: Pool,
    heldCountMax: number,
    heldCount: number,
    holdAvailable: number,
  ) {
    function testCounts() {
      expect({
        heldCountMax: pool.heldCountMax,
        heldCount: pool.heldCount,
        holdAvailable: pool.holdAvailable,
        releaseAvailable: pool.releaseAvailable,
      }).toEqual({
        heldCountMax,
        heldCount,
        holdAvailable,
        releaseAvailable: heldCount,
      })
    }

    testCounts()
    for (let count = 0; count <= 4; count++) {
      const canHold = heldCount === 0 || count <= holdAvailable
      expect(pool.canHold(count)).toBe(canHold)
      expect(pool.hold(count)).toBe(canHold)
      if (canHold) {
        expect(pool.heldCount).toBe(heldCount + count)
        expect(pool.release(count)).toBe(count)
      }
      testCounts()
    }
  }

  it('base', () => {
    const pool = new Pool(3)
    test(pool, 3, 0, 3)
    expect(pool.hold(1)).toBe(true)
    test(pool, 3, 1, 2)
    expect(pool.hold(2)).toBe(true)
    test(pool, 3, 3, 0)
    expect(pool.release(2)).toBe(2)
    test(pool, 3, 1, 2)
    expect(pool.release(1)).toBe(1)
    test(pool, 3, 0, 3)
  })

  it('an empty pool holds any count', () => {
    for (const heldCountMax of [0, 2]) {
      const pool = new Pool(heldCountMax)
      test(pool, heldCountMax, 0, heldCountMax)
      expect(pool.hold(3)).toBe(true)
      test(pool, heldCountMax, 3, 0)
      expect(pool.release(3)).toBe(3)
      test(pool, heldCountMax, 0, heldCountMax)
    }
  })

  it('release of more slots than the pool holds', () => {
    const pool = new Pool(2)
    expect(pool.release(1, true)).toBe(0)
    pool.hold(2)
    expect(() => pool.release(3)).toThrow(
      '[Pool][release] count (3) > releaseAvailable (2)',
    )
    test(pool, 2, 2, 0)
    expect(pool.release(3, true)).toBe(2)
    test(pool, 2, 0, 2)
  })

  it('tick waits for the next release', async () => {
    const pool = new Pool(2)
    expect(pool.tick()).toBeUndefined()
    pool.hold(2)
    let ticksCount = 0
    const ticks = [
      pool.tick(),
      pool.tick(new AbortControllerFast().signal),
    ].map(async tick => {
      await tick
      ticksCount++
    })
    pool.release(0)
    await delay(1)
    expect(ticksCount).toBe(0)
    pool.release(1)
    await Promise.all(ticks)
    expect(ticksCount).toBe(2)

    const tick = pool.tick()
    expect(tick).toBeInstanceOf(Promise)
    pool.release(1)
    await tick
    expect(pool.tick()).toBeUndefined()
  })

  it('tick rejects when the signal aborts, and leaves no subscription', async () => {
    const pool = new Pool(1)
    pool.hold(1)
    const abortController = new AbortControllerFast()
    const tick = pool.tick(abortController.signal)
    abortController.abort('reason')
    await expect(tick).rejects.toBe('reason')

    const abortSignal = new AbortSignalMock()
    const tickReleased = pool.tick(abortSignal)
    expect(abortSignal.subscriptionCount).toBe(1)
    pool.release(1)
    await tickReleased
    expect(abortSignal.subscriptionCount).toBe(0)
  })

  it('errors', () => {
    for (const heldCountMax of [-1, 0.5, NaN, Infinity]) {
      expect(() => new Pool(heldCountMax)).toThrow(
        `[Pool][constructor] heldCountMax (${heldCountMax}) should be an integer >= 0`,
      )
    }
    const pool = new Pool(2)
    pool.hold(1)
    expect(() => pool.canHold(NaN)).toThrow(
      '[Pool][canHold] count (NaN) should be an integer >= 0',
    )
    expect(() => pool.hold(NaN)).toThrow(
      '[Pool][hold] count (NaN) should be an integer >= 0',
    )
    expect(() => pool.release(NaN)).toThrow(
      '[Pool][release] count (NaN) should be an integer >= 0',
    )
    expect(() => pool.release(NaN, true)).toThrow(
      '[Pool][release] count (NaN) should be an integer >= 0',
    )
    expect(pool.heldCount).toBe(1)
  })
})

describe('poolWait', () => {
  it('waits until count slots are free, and holds as many as hold says', async () => {
    async function test(
      hold: null | undefined | boolean | number,
      countFree: number,
      countHeld: number,
    ) {
      const pool = new Pool(4)
      pool.hold(4)
      let isResolved = false
      const promise = poolWait({ pool, count: 2, hold }).then(() => {
        isResolved = true
      })
      for (let i = 0; i < countFree; i++) {
        await delay(1)
        expect(isResolved).toBe(false)
        pool.release(1)
      }
      await promise
      expect(pool.heldCount).toBe(4 - countFree + countHeld)
    }

    await test(undefined, 2, 0)
    await test(null, 2, 0)
    await test(false, 2, 0)
    await test(true, 2, 2)
    await test(0, 2, 0)
    await test(1, 2, 1)
    await test(2, 2, 2)
    await test(3, 3, 3)
  })

  it('the calls get their slots one after another, by their priority', async () => {
    const pool = new Pool(2)
    pool.hold(2)
    const order: string[] = []
    async function wait(name: string, count: number, priority: number) {
      await poolWait({
        pool,
        count,
        hold: true,
        priority: priorityCreate(priority),
      })
      order.push(name)
    }

    const promises = [wait('last', 1, 3), wait('first', 2, 1)]
    await delay(1)
    // It could hold the slot that is free after the next release, but the call that waits for two slots came first
    promises.push(wait('second', 1, 0))
    pool.release(1)
    await delay(1)
    expect(order).toEqual([])
    pool.release(1)
    await delay(1)
    expect(order).toEqual(['first'])
    pool.release(2)
    await Promise.all(promises)
    expect(order).toEqual(['first', 'second', 'last'])
    expect(pool.heldCount).toBe(2)
  })

  it('an abort ends the wait and holds nothing', async () => {
    const pool = new Pool(1)
    pool.hold(1)
    const abortControllers = [
      new AbortControllerFast(),
      new AbortControllerFast(),
    ]
    const aborted = abortControllers.map(o =>
      poolWait({ pool, count: 1, hold: true, abortSignal: o.signal }),
    )
    const last = poolWait({ pool, count: 1, hold: true })
    await delay(1)
    // The first call waits for a release, and the second one for its turn
    abortControllers.forEach((o, i) => {
      o.abort(i)
    })
    await expect(Promise.allSettled(aborted)).resolves.toEqual([
      { status: 'rejected', reason: 0 },
      { status: 'rejected', reason: 1 },
    ])
    await expect(
      poolWait({
        pool: new Pool(1),
        count: 1,
        hold: true,
        abortSignal: abortControllers[0].signal,
      }),
    ).rejects.toBe(0)
    expect(pool.heldCount).toBe(1)
    pool.release(1)
    await last
    expect(pool.heldCount).toBe(1)
  })
})
