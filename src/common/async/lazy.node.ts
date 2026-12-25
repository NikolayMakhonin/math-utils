import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'
import { Lazy, LazyWithId } from './lazy'
import { delay } from './wait/delay'

describe('lazy', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./lazy.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(1575)
  })

  it('an error of a promise given to the method set is an unhandled rejection only when nobody handles it', async () => {
    async function test(
      set: (value: Promise<number>) => void,
      isHandled: boolean,
    ) {
      const error = new Error('error')
      const unhandled: unknown[] = []
      function onUnhandledRejection(err: unknown) {
        unhandled.push(err)
      }
      process.on('unhandledRejection', onUnhandledRejection)
      try {
        const promise = Promise.reject(error)
        if (isHandled) {
          promise.catch(() => {})
        }
        set(promise)
        // Node.js reports the rejections after the last microtask, so a timer has to pass
        await delay(1)
      } finally {
        process.off('unhandledRejection', onUnhandledRejection)
      }
      expect(unhandled).toEqual(isHandled ? [] : [error])
    }

    for (const isHandled of [false, true]) {
      const lazy = new Lazy({ func: () => 1, persistValue: true })
      await test(value => lazy.set(value), isHandled)
      const lazyWithId = new LazyWithId<string, number>({
        func: () => 1,
        persistValue: true,
      })
      await test(value => lazyWithId.set('id', value), isHandled)
    }
  })
})
