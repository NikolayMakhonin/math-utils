import { describe, it, expect } from 'vitest'
import { Priority, priorityCompare, priorityCreate } from './Priority'

describe('Priority', () => {
  it('base', () => {
    const parent = new Priority(1)
    expect(parent.order).toBe(1)
    expect(parent.parent).toBeNull()
    expect(parent.branch).toEqual([1])

    const priority = new Priority(2, parent)
    expect(priority.order).toBe(2)
    expect(priority.parent).toBe(parent)
    expect(priority.branch).toEqual([2, 1])
  })

  it('stays the same when a caller changes the array of branch', () => {
    const priority = new Priority(3, new Priority(2, new Priority(1)))
    priority.branch.reverse()
    expect(priorityCompare(priority, new Priority(2))).toBe(-1)
    expect(priority.branch).toEqual([3, 2, 1])
  })

  it('errors', () => {
    expect(() => new Priority(NaN)).toThrow(
      '[Priority][constructor] order should not be NaN',
    )
  })
})

describe('priorityCreate', () => {
  it('base', () => {
    const parent = new Priority(1)
    expect(priorityCreate(2)).toEqual(new Priority(2))
    expect(priorityCreate(2, parent)).toEqual(new Priority(2, parent))
    expect(priorityCreate(null)).toBeNull()
    expect(priorityCreate(undefined, null)).toBeNull()
    expect(priorityCreate(null, parent)).toBe(parent)
    expect(priorityCreate(undefined, parent)).toBe(parent)
  })

  it('errors', () => {
    expect(() => priorityCreate(NaN, new Priority(1))).toThrow(
      '[Priority][constructor] order should not be NaN',
    )
  })
})

describe('priorityCompare', () => {
  function test(
    a: Priority | null | undefined,
    b: Priority | null | undefined,
    expected: number,
  ) {
    expect(priorityCompare(a, b)).toBe(expected)
  }

  it('base', () => {
    test(undefined, null, 0)
    test(undefined, new Priority(0), 0)
    test(undefined, new Priority(1), -1)
    test(new Priority(1), undefined, 1)
    test(new Priority(-0), new Priority(0), 0)
    test(new Priority(-Infinity), new Priority(Infinity), -1)
    test(new Priority(Infinity), new Priority(Infinity), 0)
  })
})
