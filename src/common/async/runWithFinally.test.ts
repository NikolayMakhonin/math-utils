import { describe, it, expect, expectTypeOf } from 'vitest'
import { EMPTY_FUNC } from 'src/common/constants'
import type { PromiseOrValue } from 'src/common/types/common'
import { runWithFinally } from './runWithFinally'

describe('runWithFinally', () => {
  // The type is unknown, because PromiseLike refuses a then method that returns nothing. Code without types can give
  // such an object
  function thenableOf(value: unknown): unknown {
    return {
      then(onFulfilled: (value: unknown) => void) {
        onFulfilled(value)
      },
    }
  }

  it('base', async () => {
    const events: string[] = []
    function onFinally() {
      events.push('finally')
    }

    expect(runWithFinally(null, () => 1, onFinally)).toBe(1)
    expect(events).toEqual(['finally'])

    const result = runWithFinally(null, () => Promise.resolve(2), onFinally)
    expect(events).toEqual(['finally'])
    expect(await result).toBe(2)
    expect(events).toEqual(['finally', 'finally'])

    expect(
      runWithFinally(
        () => 3,
        context => context + 1,
        null,
      ),
    ).toBe(4)
    expect(
      await runWithFinally(
        () => Promise.resolve(5),
        context => context + 1,
        onFinally,
      ),
    ).toBe(6)
    expect(events).toEqual(['finally', 'finally', 'finally'])
  })

  it('onFinally runs once when it throws after func returns a value', () => {
    let count = 0
    expect(() =>
      runWithFinally(
        null,
        () => 1,
        () => {
          count++
          throw new Error('error of onFinally')
        },
      ),
    ).toThrow('error of onFinally')
    expect(count).toBe(1)
  })

  it('onFinally runs once after func throws or rejects, and the error comes out as func gave it', async () => {
    const error = new Error('error of func')
    let count = 0
    function onFinally() {
      count++
    }
    expect(() =>
      runWithFinally(
        null,
        () => {
          throw error
        },
        onFinally,
      ),
    ).toThrow(error)
    expect(count).toBe(1)
    await expect(
      runWithFinally(null, () => Promise.reject(error), onFinally),
    ).rejects.toBe(error)
    expect(count).toBe(2)
  })

  it('waits for the promise of onFinally, whose error replaces the error of func', async () => {
    const errorFunc = new Error('error of func')
    const errorFinally = new Error('error of onFinally')
    function funcThrow(): number {
      throw errorFunc
    }
    const events: string[] = []
    const result = runWithFinally(
      null,
      () => 1,
      () =>
        Promise.resolve().then(() => {
          events.push('finally')
        }),
    )
    expect(result).toBeInstanceOf(Promise)
    expect(events).toEqual([])
    expect(await result).toBe(1)
    expect(events).toEqual(['finally'])
    await expect(
      runWithFinally(null, funcThrow, () => Promise.resolve()),
    ).rejects.toBe(errorFunc)
    expect(() =>
      runWithFinally(null, funcThrow, () => {
        throw errorFinally
      }),
    ).toThrow(errorFinally)
    await expect(
      runWithFinally(null, funcThrow, () => Promise.reject(errorFinally)),
    ).rejects.toBe(errorFinally)
  })

  it('gives an error of init to the caller and does not call onFinally', async () => {
    const error = new Error('error of init')
    let count = 0
    function onFinally() {
      count++
    }
    expect(() =>
      runWithFinally(
        () => {
          throw error
        },
        () => 1,
        onFinally,
      ),
    ).toThrow(error)
    await expect(
      runWithFinally(
        () => Promise.reject(error),
        () => 1,
        onFinally,
      ),
    ).rejects.toBe(error)
    expect(count).toBe(0)
  })

  it('reads a thenable of init, func, or onFinally as await does, also if its then method returns nothing', async () => {
    const error = new Error('error of func')
    const events: string[] = []
    function onFinally() {
      events.push('finally')
    }
    const result = runWithFinally(null, () => thenableOf(7), null)
    expect(result).toBeInstanceOf(Promise)
    expect(await result).toBe(7)
    expect(await runWithFinally(null, () => thenableOf(8), onFinally)).toBe(8)
    expect(events).toEqual(['finally'])
    expect(
      await runWithFinally(
        () => thenableOf(9),
        context => [context],
        null,
      ),
    ).toEqual([9])
    await expect(
      runWithFinally(
        null,
        () => 10,
        () => thenableOf(undefined),
      ),
    ).resolves.toBe(10)
    await expect(
      runWithFinally(
        null,
        () => {
          throw error
        },
        () => thenableOf(undefined),
      ),
    ).rejects.toBe(error)
  })

  it('types a call by what init, func, and onFinally return, also with explicit type arguments', () => {
    const set = new Set<number>()
    function onFinallyUnknown(): unknown {
      return undefined
    }
    expectTypeOf(runWithFinally(null, () => 1, null)).toEqualTypeOf<
      PromiseOrValue<number>
    >()
    expectTypeOf(
      runWithFinally(
        null,
        () => 1,
        () => set.add(1),
      ),
    ).toEqualTypeOf<PromiseOrValue<number>>()
    expectTypeOf(runWithFinally(null, () => 1, EMPTY_FUNC)).toEqualTypeOf<
      PromiseOrValue<number>
    >()
    expectTypeOf(runWithFinally(null, () => 1, onFinallyUnknown)).toEqualTypeOf<
      PromiseOrValue<number>
    >()
    expectTypeOf(
      runWithFinally(
        null,
        () => 1,
        () => Promise.resolve(2),
      ),
    ).toEqualTypeOf<PromiseOrValue<number>>()
    expectTypeOf(
      runWithFinally(
        () => Promise.resolve(1),
        context => context + 1,
        () => set.delete(1),
      ),
    ).toEqualTypeOf<Promise<number>>()
    expectTypeOf(
      runWithFinally<number, string>(
        () => 1,
        () => Promise.resolve('x'),
        null,
      ),
    ).toEqualTypeOf<Promise<string>>()
  })
})
