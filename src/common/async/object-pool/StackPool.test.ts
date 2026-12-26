import { describe, it, expect } from 'vitest'
import { StackPool } from './StackPool'

describe('StackPool', () => {
  it('base', () => {
    const stackPool = new StackPool<{ id: number }>()
    stackPool.release([{ id: 1 }, { id: 2 }, { id: 3 }, { id: 5 }], 1, 3)
    expect(stackPool.objects.map(o => o.id)).toEqual([2, 3])
    // An end after the end of the array means its end
    stackPool.release([{ id: 4 }], 0, 2)
    expect(stackPool.objects.map(o => o.id)).toEqual([2, 3, 4])
    expect(stackPool.get(0)).toEqual([])
    expect(stackPool.get(2).map(o => o.id)).toEqual([3, 4])
    expect(stackPool.get(5).map(o => o.id)).toEqual([2])
    expect(stackPool.size).toBe(0)
  })

  it('release skips null and undefined, but no other value', () => {
    const stackPool = new StackPool<number | null | undefined>()
    stackPool.release([null, 0, undefined, 1])
    expect(stackPool.objects).toEqual([0, 1])
  })

  it('errors', () => {
    const stackPool = new StackPool<{ id: number }>()
    stackPool.release([{ id: 1 }])
    expect(() => stackPool.get(-1)).toThrow(
      '[StackPool][get] count (-1) should be an integer >= 0',
    )
    expect(() => stackPool.release([{ id: 2 }, { id: 3 }], 0, 1.5)).toThrow(
      '[StackPool][release] start (0) and end (1.5) should be integers with 0 <= start <= end',
    )
    expect(stackPool.objects.map(o => o.id)).toEqual([1])
  })
})
