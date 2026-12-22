import { describe, it, expect } from 'vitest'
import { promiseRejected, rejectAsResolve } from './rejectAsResolve'

// Many calls, because an error of a JIT compiler shows only in the code that it has compiled.
// In the WebKit of Safari 26.2 to 26.4 such an error fulfilled promises that had to reject.
// It began between the 75th and the 145th call of these tests
// see: https://github.com/WebKit/WebKit/commit/78c04ea7a1bc88f883951d5b5a1ad75dd4676e4e
const CALLS_COUNT = 1000

describe('rejectAsResolve', () => {
  async function test(reason: unknown) {
    await expect(
      new Promise(resolve => {
        rejectAsResolve(resolve, reason)
      }),
    ).rejects.toBe(reason)
  }

  it('base', async () => {
    await test(undefined)
    await test(null)
    await test('reason')
    await test(new Error('reason'))
  })

  it('each of many calls rejects with its reason', async () => {
    for (let i = 0; i < CALLS_COUNT; i++) {
      await test(i)
    }
  })
})

describe('promiseRejected', () => {
  async function test(reason: unknown) {
    await expect(promiseRejected(reason)).rejects.toBe(reason)
  }

  it('base', async () => {
    await test(undefined)
    await test(null)
    await test('reason')
    await test(new Error('reason'))
  })

  it('each of many calls rejects with its reason', async () => {
    for (let i = 0; i < CALLS_COUNT; i++) {
      await test(i)
    }
  })
})
