import { describe, it, expect } from 'vitest'
import { type LockFunc, Locker, LockerWithId } from './Locker'
import { ManualPromise } from './promise/ManualPromise'
import { waitMicrotasks } from './wait/waitMicrotasks'
import type { PromiseOrValue } from 'src/common/types/common'

describe('Locker', () => {
  it('base', async () => {
    const locker = new Locker()
    expect(locker.hasQueued).toBe(false)
    expect(locker.lock(() => 1)).toBe(1)
    expect(locker.hasQueued).toBe(false)
    const result = locker.lock(() => Promise.resolve(2))
    expect(locker.hasQueued).toBe(true)
    expect(await result).toBe(2)
    expect(locker.hasQueued).toBe(false)
  })

  it('operations run one at a time in the order of the calls', async () => {
    const locker = new Locker()
    const events: string[] = []
    const ends = [new ManualPromise(), new ManualPromise(), new ManualPromise()]
    const results: Promise<void>[] = []
    for (let i = 0; i < ends.length; i++) {
      results.push(
        locker.lock(async () => {
          events.push(`start ${i}`)
          await ends[i].promise
          events.push(`end ${i}`)
        }),
      )
    }
    expect(events).toEqual(['start 0'])

    ends[2].resolve()
    ends[1].resolve()
    ends[0].resolve()
    await results[0]
    expect(locker.hasQueued).toBe(true)

    await Promise.all(results)
    expect(events).toEqual([
      'start 0',
      'end 0',
      'start 1',
      'end 1',
      'start 2',
      'end 2',
    ])
    expect(locker.hasQueued).toBe(false)
  })

  it('an operation that throws or rejects lets the next one run', async () => {
    const locker = new Locker()
    const result0 = locker.lock(() => Promise.reject(new Error('error 0')))
    const result1 = locker.lock(() => {
      throw new Error('error 1')
    })
    const result2 = locker.lock(() => 2)
    await expect(result0).rejects.toThrow('error 0')
    await expect(result1).rejects.toThrow('error 1')
    expect(await result2).toBe(2)
    expect(locker.hasQueued).toBe(false)
  })

  it('frees the lock also if the result throws when its then property is read', () => {
    const locker = new Locker()
    const result = {
      get then() {
        throw new Error('no then')
      },
    }
    expect(() => locker.lock(() => result)).toThrow('no then')
    expect(locker.hasQueued).toBe(false)
  })

  it('waits for a thenable as await does, also if its then method returns nothing', async () => {
    const locker = new Locker()
    const events: string[] = []
    const end = new ManualPromise<number>()
    const result0 = locker.lock((): unknown => ({
      then(onFulfilled: (value: number) => void) {
        events.push('then')
        void end.promise.then(onFulfilled)
      },
    }))
    const result1 = locker.lock(() => events.push('next'))
    expect(locker.hasQueued).toBe(true)
    end.resolve(1)
    expect(await result0).toBe(1)
    await result1
    expect(events).toEqual(['then', 'next'])
    expect(locker.hasQueued).toBe(false)

    const resultAtOnce = locker.lock((): unknown => ({
      then(onFulfilled: (value: number) => void) {
        onFulfilled(2)
      },
    }))
    expect(await resultAtOnce).toBe(2)
    expect(locker.hasQueued).toBe(false)
  })

  it('a call inside a running operation waits for the end of this operation', async () => {
    const locker = new Locker()
    const events: string[] = []
    const innerEnd = new ManualPromise()
    let inner: unknown
    const outer = locker.lock(async () => {
      events.push(`outer start ${locker.hasQueued}`)
      inner = locker.lock(async () => {
        events.push('inner start')
        await innerEnd.promise
        events.push('inner end')
      })
      await Promise.resolve()
      events.push('outer end')
    })
    const last = locker.lock(() => events.push('last'))

    await outer
    innerEnd.resolve()
    await Promise.all([inner, last])
    expect(events).toEqual([
      'outer start true',
      'outer end',
      'inner start',
      'inner end',
      'last',
    ])
  })
})

describe('LockerWithId', () => {
  it('a third call of an id waits while the second one runs', async () => {
    const locker = new LockerWithId<string>()
    const events: string[] = []
    const ends = [new ManualPromise(), new ManualPromise(), new ManualPromise()]
    function lock(index: number) {
      return locker.lock('id', async () => {
        events.push(`start ${index}`)
        await ends[index].promise
        events.push(`end ${index}`)
      })
    }

    const result0 = lock(0)
    const result1 = lock(1)
    ends[0].resolve()
    await result0
    await waitMicrotasks()
    expect(events).toEqual(['start 0', 'end 0', 'start 1'])

    const result2 = lock(2)
    expect(events).toEqual(['start 0', 'end 0', 'start 1'])
    expect(locker.hasQueued('id')).toBe(true)

    ends[1].resolve()
    ends[2].resolve()
    await Promise.all([result1, result2])
    expect(events).toEqual([
      'start 0',
      'end 0',
      'start 1',
      'end 1',
      'start 2',
      'end 2',
    ])
    expect(locker.hasQueued('id')).toBe(false)
  })

  it('each id has a lock of its own', async () => {
    const locker = new LockerWithId<string>()
    const end = new ManualPromise<number>()
    const result = locker.lock('a', () => end.promise)
    expect(locker.hasQueued('a')).toBe(true)
    expect(locker.hasQueued('b')).toBe(false)
    expect(locker.lock('b', () => locker.hasQueued('b'))).toBe(true)
    expect(locker.hasQueued('b')).toBe(false)
    end.resolve(1)
    expect(await result).toBe(1)
    expect(locker.hasQueued('a')).toBe(false)
  })
})

describe('Locker and LockerWithId', () => {
  const KINDS = ['value', 'throw', 'resolve', 'reject', 'nested'] as const
  type Kind = (typeof KINDS)[number]

  // The operations have to start in the order of the calls, and never while another one runs
  async function testSequence(
    lock: LockFunc,
    hasQueued: () => boolean,
    kinds: Kind[],
  ) {
    const calls: string[] = []
    const starts: string[] = []
    const results: Promise<PromiseSettledResult<unknown>[]>[] = []
    let running: string | null = null

    function start(name: string) {
      expect(running).toBeNull()
      expect(hasQueued()).toBe(true)
      running = name
      starts.push(name)
    }

    async function runAsync(name: string, kind: Kind) {
      start(name)
      if (kind === 'nested') {
        call(`${name} nested`, 'resolve')
      }
      await Promise.resolve()
      expect(running).toBe(name)
      running = null
      if (kind === 'reject') {
        throw new Error(name)
      }
      return name
    }

    function runSync(name: string, kind: Kind) {
      start(name)
      running = null
      if (kind === 'throw') {
        throw new Error(name)
      }
      return name
    }

    function call(name: string, kind: Kind) {
      calls.push(name)
      const isSync = kind === 'value' || kind === 'throw'
      let result: PromiseOrValue<unknown>
      try {
        result = lock(() =>
          isSync ? runSync(name, kind) : runAsync(name, kind),
        )
      } catch (err) {
        result = Promise.reject(err)
      }
      results.push(Promise.allSettled([result]))
    }

    kinds.forEach((kind, i) => {
      call(`${i} ${kind}`, kind)
    })
    // The list `results` grows during the loop, because an operation adds the result of its nested call while it runs
    for (let i = 0; i < results.length; i++) {
      const [result] = await results[i]
      const isError = /throw|reject/u.test(calls[i])
      expect(result.status).toBe(isError ? 'rejected' : 'fulfilled')
    }
    expect(starts).toEqual(calls)
    expect(hasQueued()).toBe(false)
  }

  it('operations of every kind run one at a time, in the order of the calls', async () => {
    for (const kind0 of KINDS) {
      for (const kind1 of KINDS) {
        for (const kind2 of KINDS) {
          const kinds = [kind0, kind1, kind2]
          const locker = new Locker()
          await testSequence(
            handler => locker.lock(handler),
            () => locker.hasQueued,
            kinds,
          )
          const lockerWithId = new LockerWithId<string>()
          await testSequence(
            handler => lockerWithId.lock('id', handler),
            () => lockerWithId.hasQueued('id'),
            kinds,
          )
        }
      }
    }
  })
})
