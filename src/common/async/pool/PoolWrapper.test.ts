import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { describe, expect, it } from 'vitest'
import { Pool } from './Pool'
import { PoolWrapper } from './PoolWrapper'

describe('PoolWrapper', () => {
  it('does what its pool does', async () => {
    const pool = new Pool(3)
    const wrapper = new PoolWrapper(pool)
    function testCounts(heldCount: number) {
      expect({
        heldCountMax: wrapper.heldCountMax,
        heldCount: wrapper.heldCount,
        holdAvailable: wrapper.holdAvailable,
        releaseAvailable: wrapper.releaseAvailable,
      }).toEqual({
        heldCountMax: 3,
        heldCount,
        holdAvailable: 3 - heldCount,
        releaseAvailable: heldCount,
      })
      expect(pool.heldCount).toBe(heldCount)
    }

    expect(wrapper.priorityQueue).toBe(pool.priorityQueue)
    testCounts(0)
    expect(wrapper.tick()).toBeUndefined()

    expect(wrapper.hold(2)).toBe(true)
    testCounts(2)
    expect(wrapper.canHold(1)).toBe(true)
    expect(wrapper.canHold(2)).toBe(false)
    expect(wrapper.hold(2)).toBe(false)
    testCounts(2)

    const abortController = new AbortControllerFast()
    const tick = wrapper.tick(abortController.signal)
    abortController.abort('reason')
    await expect(tick).rejects.toBe('reason')

    expect(() => wrapper.release(3)).toThrow(
      '[Pool][release] count (3) > releaseAvailable (2)',
    )
    expect(wrapper.release(1)).toBe(1)
    testCounts(1)
    expect(wrapper.release(3, true)).toBe(1)
    testCounts(0)
  })
})
