import { describe, expect, it } from 'vitest'
import { toPromise } from './toPromise'

describe('toPromise', () => {
  async function test(value: unknown) {
    const promise = toPromise(value)
    expect(promise).toBeInstanceOf(Promise)
    expect(await promise).toBe(value)
  }

  it('base', async () => {
    const promise = Promise.resolve(1)
    expect(toPromise(promise)).toBe(promise)
    await test(undefined)
    await test(null)
    await test(0)
    await test('text')
    await test({})
    await test({ then: 1 })
  })

  it('an object with a then method becomes a promise that calls its then at once and settles as it does', async () => {
    let thenCalls = 0
    const resolved = toPromise<unknown>({
      then(onFulfilled: (value: number) => void) {
        thenCalls++
        onFulfilled(2)
      },
    })
    expect(thenCalls).toBe(1)
    await expect(resolved).resolves.toBe(2)

    const error = new Error('rejected')
    await expect(
      toPromise({
        then(_onFulfilled: unknown, onRejected: (reason: unknown) => void) {
          onRejected(error)
        },
      }),
    ).rejects.toBe(error)
  })
})
