import { describe, expect, expectTypeOf, it } from 'vitest'
import type { PromiseOrValue } from 'src/common/types/common'
import { promiseLikeToPromise } from './promiseLikeToPromise'

describe('promiseLikeToPromise', () => {
  function test(value: unknown) {
    expect(promiseLikeToPromise(value)).toBe(value)
  }

  it('base', () => {
    test(Promise.resolve(1))
    test(undefined)
    test(null)
    test(0)
    test('text')
    test({})
    test({ then: 1 })
  })

  it('an object with a then method becomes a promise that calls its then at once and settles as it does', async () => {
    let thenCalls = 0
    const resolved = promiseLikeToPromise<unknown>({
      then(onFulfilled: (value: number) => void) {
        thenCalls++
        onFulfilled(2)
      },
    })
    expect(thenCalls).toBe(1)
    expect(resolved).toBeInstanceOf(Promise)
    await expect(resolved).resolves.toBe(2)

    const error = new Error('rejected')
    await expect(
      promiseLikeToPromise({
        then(_onFulfilled: unknown, onRejected: (reason: unknown) => void) {
          onRejected(error)
        },
      }),
    ).rejects.toBe(error)
    await expect(
      promiseLikeToPromise({
        then() {
          throw error
        },
      }),
    ).rejects.toBe(error)
  })

  it('types the result as a promise for a promise, and as a promise or a value for either of them', () => {
    function promiseOrValue(): PromiseOrValue<number> {
      return 1
    }
    expectTypeOf(promiseLikeToPromise(Promise.resolve(1))).toEqualTypeOf<
      Promise<number>
    >()
    expectTypeOf(promiseLikeToPromise(promiseOrValue())).toEqualTypeOf<
      PromiseOrValue<number>
    >()
  })
})
