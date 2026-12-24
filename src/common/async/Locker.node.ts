import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'
import { type LockFunc, Locker, LockerWithId } from './Locker'
import { delay } from './wait/delay'

describe('Locker', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./Locker.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(726)
  })

  it('an error is reported as an unhandled rejection when the caller ignores the result', async () => {
    async function test(lock: LockFunc) {
      const errors = [new Error('on a free lock'), new Error('after a wait')]
      const unhandled: unknown[] = []
      function onUnhandledRejection(err: unknown) {
        unhandled.push(err)
      }
      process.on('unhandledRejection', onUnhandledRejection)
      try {
        errors.forEach(err => {
          void lock(() => Promise.reject(err))
        })
        // Node.js reports the rejections after the last microtask, so a timer has to pass
        await delay(1)
      } finally {
        process.off('unhandledRejection', onUnhandledRejection)
      }
      expect(unhandled).toEqual(errors)
    }

    const locker = new Locker()
    await test(handler => locker.lock(handler))
    const lockerWithId = new LockerWithId<string>()
    await test(handler => lockerWithId.lock('id', handler))
  })
})
