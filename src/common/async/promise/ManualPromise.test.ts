import { describe, it, expect } from 'vitest'
import { ManualPromise } from './ManualPromise'

describe('ManualPromise', () => {
  it('base', async () => {
    const withoutValue = new ManualPromise()
    withoutValue.resolve()
    await expect(withoutValue.promise).resolves.toBeUndefined()

    const resolved = new ManualPromise<number>()
    resolved.resolve(1)
    await expect(resolved.promise).resolves.toBe(1)

    const error = new Error('reason')
    const rejected = new ManualPromise<number>()
    rejected.reject(error)
    await expect(rejected.promise).rejects.toBe(error)

    const rejectedWithoutError = new ManualPromise<number>()
    rejectedWithoutError.reject('reason')
    await expect(rejectedWithoutError.promise).rejects.toBe('reason')
  })

  it('stays pending until resolve or reject', async () => {
    const manualPromise = new ManualPromise<string>()
    const timeout = new Promise<string>(resolve => {
      setTimeout(resolve, 0, 'pending')
    })
    expect(await Promise.race([manualPromise.promise, timeout])).toBe('pending')
  })

  it('settles once, by the first call of resolve or reject', async () => {
    const resolvedFirst = new ManualPromise<number>()
    resolvedFirst.resolve(1)
    resolvedFirst.resolve(2)
    resolvedFirst.reject(new Error('reason'))
    await expect(resolvedFirst.promise).resolves.toBe(1)

    const error = new Error('reason')
    const rejectedFirst = new ManualPromise<number>()
    rejectedFirst.reject(error)
    rejectedFirst.resolve(1)
    rejectedFirst.reject(new Error('another reason'))
    await expect(rejectedFirst.promise).rejects.toBe(error)
  })

  it('settles like a promise that was passed to resolve', async () => {
    const fromResolved = new ManualPromise<number>()
    fromResolved.resolve(Promise.resolve(1))
    await expect(fromResolved.promise).resolves.toBe(1)

    const error = new Error('reason')
    const fromRejected = new ManualPromise<number>()
    fromRejected.resolve(Promise.reject(error))
    await expect(fromRejected.promise).rejects.toBe(error)
  })

  it('resolve and reject work also when they are called as plain functions, without the object', async () => {
    const resolved = new ManualPromise<number>()
    const { resolve } = resolved
    resolve(1)
    await expect(resolved.promise).resolves.toBe(1)

    const error = new Error('reason')
    const rejected = new ManualPromise<number>()
    const { reject } = rejected
    reject(error)
    await expect(rejected.promise).rejects.toBe(error)
  })
})
