import { describe, it, expect } from 'vitest'
import type { PromiseOrValue } from 'src/common/types/common'
import { Lazy, LazyWithId, toLazyFunc, type LazyOptions } from './lazy'
import { ManualPromise } from './promise/ManualPromise'

type LazyLike<T> = {
  run: () => PromiseOrValue<T>
  set: (value: PromiseOrValue<T>) => void
}

// LazyWithId does for each id what Lazy does, so every case runs on both
const CLASSES: Record<string, <T>(options: LazyOptions<T>) => LazyLike<T>> = {
  Lazy: options => new Lazy(options),
  LazyWithId: <T>({ func, ...options }: LazyOptions<T>): LazyLike<T> => {
    const lazy = new LazyWithId<string, T>({ ...options, func: () => func() })
    return {
      run: () => lazy.run('id'),
      set: value => {
        lazy.set('id', value)
      },
    }
  },
}

for (const [name, create] of Object.entries(CLASSES)) {
  describe(`${name}, one id`, () => {
    it('calls func at every run, but with persistValue only at the first run', () => {
      let countCalls = 0
      function func() {
        countCalls++
        return countCalls
      }
      const lazy = create({ func })
      expect(lazy.run()).toBe(1)
      expect(lazy.run()).toBe(2)
      const lazyPersist = create({ func, persistValue: true })
      expect(lazyPersist.run()).toBe(3)
      expect(lazyPersist.run()).toBe(3)
    })

    it('keeps every value with persistValue, also undefined, null, false, 0, and a function', () => {
      function test(value: unknown) {
        let countCalls = 0
        const lazy = create({
          func: () => {
            countCalls++
            return value
          },
          persistValue: true,
        })
        expect(lazy.run()).toBe(value)
        expect(lazy.run()).toBe(value)
        expect(countCalls).toBe(1)
        lazy.set(1)
        lazy.set(value)
        expect(lazy.run()).toBe(value)
        expect(countCalls).toBe(1)
      }
      test(undefined)
      test(null)
      test(false)
      test(0)
      test(() => 1)
    })

    it('gives a pending promise of func to all runs, and a kept value without a promise', async () => {
      let countCalls = 0
      function func() {
        countCalls++
        return Promise.resolve(countCalls)
      }
      const lazy = create({ func })
      // Runs at the same time share one call of func
      const promise = lazy.run()
      expect(lazy.run()).toBe(promise)
      expect(await promise).toBe(1)
      expect(await lazy.run()).toBe(2)
      const lazyPersist = create({ func, persistValue: true })
      const promisePersist = lazyPersist.run()
      expect(lazyPersist.run()).toBe(promisePersist)
      expect(await promisePersist).toBe(3)
      // A kept value comes without a promise
      expect(lazyPersist.run()).toBe(3)
    })

    it('errors', async () => {
      let countCalls = 0
      async function test(
        error: unknown,
        options: Omit<LazyOptions<number>, 'func'>,
      ) {
        countCalls = 0
        const lazyThrow = create({
          ...options,
          func: () => {
            countCalls++
            throw error
          },
        })
        expect(getThrown(() => lazyThrow.run())).toEqual([error])
        expect(getThrown(() => lazyThrow.run())).toEqual([error])
        expect(countCalls).toBe(options.persistError ? 1 : 2)

        countCalls = 0
        const lazyReject = create({
          ...options,
          func: () => {
            countCalls++
            return Promise.reject(error)
          },
        })
        await expect(lazyReject.run()).rejects.toBe(error)
        await expect(lazyReject.run()).rejects.toBe(error)
        expect(countCalls).toBe(options.persistError ? 1 : 2)
      }
      // An error can be any value, also a falsy one
      for (const error of [new Error('error'), undefined]) {
        await test(error, {})
        await test(error, { persistValue: true })
        await test(error, { persistError: true })
        await test(error, { persistValue: true, persistError: true })
      }
    })

    it('the method set replaces a kept value or error, and throws without persistValue', () => {
      const lazy = create({ func: () => 1, persistValue: true })
      lazy.set(2)
      expect(lazy.run()).toBe(2)
      lazy.set(3)
      expect(lazy.run()).toBe(3)

      const error = new Error('error')
      const lazyError = create({
        func: (): number => {
          throw error
        },
        persistValue: true,
        persistError: true,
      })
      expect(getThrown(() => lazyError.run())).toEqual([error])
      lazyError.set(4)
      expect(lazyError.run()).toBe(4)

      const lazyWithoutPersist = create({ func: () => 1 })
      expect(() => {
        lazyWithoutPersist.set(5)
      }).toThrow(
        new Error(`[${name}][set] Cannot set value when persistValue is false`),
      )
    })

    it('a call of the method set during a run changes the later runs, but not the result of this run', async () => {
      const error = new Error('error')
      async function test(persistError: boolean, isRejected: boolean) {
        const end = new ManualPromise<number>()
        const lazy = create({
          func: () => end.promise,
          persistValue: true,
          persistError,
        })
        const promise = lazy.run()
        lazy.set(2)
        expect(lazy.run()).toBe(2)
        // The end of the run does not replace the value that the method set has given
        if (isRejected) {
          end.reject(error)
          await expect(promise).rejects.toBe(error)
        } else {
          end.resolve(1)
          expect(await promise).toBe(1)
        }
        expect(lazy.run()).toBe(2)
      }
      await test(false, false)
      await test(false, true)
      await test(true, false)
      await test(true, true)

      const end = new ManualPromise<number>()
      const lazy = create({ func: () => end.promise, persistValue: true })
      const promise = lazy.run()
      lazy.set(Promise.resolve(2))
      end.resolve(1)
      expect(await promise).toBe(1)
      expect(await lazy.run()).toBe(2)
    })

    it('a promise given to the method set counts like a promise of func', async () => {
      const lazy = create({ func: () => 1, persistValue: true })
      lazy.set(Promise.resolve(2))
      expect(await lazy.run()).toBe(2)
      expect(lazy.run()).toBe(2)
      // The last call of the method decides
      lazy.set(Promise.resolve(3))
      lazy.set(4)
      expect(lazy.run()).toBe(4)
      lazy.set(5)
      lazy.set(Promise.resolve(6))
      expect(await lazy.run()).toBe(6)
      // Without persistError, the error of the promise is not kept, so the run after it calls func
      const error = new Error('error')
      lazy.set(Promise.reject(error))
      await expect(lazy.run()).rejects.toBe(error)
      expect(lazy.run()).toBe(1)

      const lazyPersistError = create({
        func: () => 1,
        persistValue: true,
        persistError: true,
      })
      lazyPersistError.set(Promise.reject(error))
      await expect(lazyPersistError.run()).rejects.toBe(error)
      await expect(lazyPersistError.run()).rejects.toBe(error)
    })

    it('reads a thenable as await does, also if its then method returns nothing or calls back at once', async () => {
      const thenables: unknown[] = [
        {
          then(resolve: (value: number) => void) {
            queueMicrotask(() => {
              resolve(1)
            })
          },
        },
        {
          then(resolve: (value: number) => void) {
            resolve(1)
          },
        },
      ]
      for (const thenable of thenables) {
        for (const persistValue of [false, true]) {
          const lazy = create({
            func: () => thenable as PromiseLike<number>,
            persistValue,
          })
          const promise = lazy.run()
          expect(promise).toBeInstanceOf(Promise)
          expect(lazy.run()).toBe(promise)
          expect(await promise).toBe(1)
          expect(await lazy.run()).toBe(1)
        }
      }
    })
  })
}

/**
 * Gives a list with the value that func throws, or an empty list if func does not throw. It is a list, because func can
 * throw undefined
 */
function getThrown(func: () => unknown): unknown[] {
  try {
    func()
  } catch (error) {
    return [error]
  }
  return []
}

describe('LazyWithId, several ids', () => {
  it('keeps the result of each id apart', () => {
    const ids: unknown[] = []
    const lazy = new LazyWithId<unknown, number>({
      func: id => {
        ids.push(id)
        return ids.length
      },
      persistValue: true,
    })
    expect(lazy.run('a')).toBe(1)
    expect(lazy.run('b')).toBe(2)
    expect(lazy.run(undefined)).toBe(3)
    lazy.set('b', 10)
    expect(lazy.run('a')).toBe(1)
    expect(lazy.run('b')).toBe(10)
    expect(lazy.run(undefined)).toBe(3)
    expect(ids).toEqual(['a', 'b', undefined])
  })
})

describe('toLazyFunc', () => {
  it('keeps a value, but no error', async () => {
    const error = new Error('error')
    let countCalls = 0
    const lazyFunc = toLazyFunc(() => {
      countCalls++
      return countCalls === 1 ? Promise.reject(error) : Promise.resolve(2)
    })
    await expect(lazyFunc()).rejects.toBe(error)
    expect(await lazyFunc()).toBe(2)
    expect(lazyFunc()).toBe(2)
    expect(countCalls).toBe(2)
  })
})
