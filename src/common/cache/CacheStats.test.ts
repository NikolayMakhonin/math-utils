import { describe, expect, it, vi } from 'vitest'
import { delay } from 'src/common/async/wait/delay'
import type { ConverterAsync } from 'src/common/converter'
import type { PromiseOrValue } from 'src/common/types/common'
import { CacheStats } from './CacheStats'
import { MemoryStorage } from './MemoryStorage'
import type { CacheStat } from './types'

describe('CacheStats', () => {
  type Entries = [key: string, stat: CacheStat][]

  function createStat(size: number): CacheStat {
    return { dateModified: 1, dateUsed: 2, size }
  }

  async function test<StatStored>(
    stats: CacheStats<string, CacheStat, StatStored>,
    entries: Entries,
  ) {
    expect(await stats.getEntries()).toEqual(new Map(entries))
    expect(await stats.getTotalSize()).toBe(
      entries.reduce((sum, [, stat]) => sum + stat.size, 0),
    )
    for (const [key, stat] of entries) {
      expect(await stats.get(key)).toEqual(stat)
    }
    expect(await stats.get('absent')).toBeNull()
  }

  it('base', async () => {
    const storage = new MemoryStorage<string, CacheStat>()
    const stats = new CacheStats({ storage })
    async function testWithStorage(entries: Entries) {
      await test(stats, entries)
      expect(storage.getEntries()).toEqual(new Map(entries))
    }

    await testWithStorage([])
    await stats.set('a', createStat(3))
    await stats.set('b', createStat(5))
    await testWithStorage([
      ['a', createStat(3)],
      ['b', createStat(5)],
    ])
    await stats.set('a', createStat(1))
    await testWithStorage([
      ['a', createStat(1)],
      ['b', createStat(5)],
    ])
    await stats.set('absent', null)
    await stats.set('a', null)
    await testWithStorage([['b', createStat(5)]])
    await stats.set('b', undefined)
    await testWithStorage([])
  })

  it('reads the storage once, at the first call', async () => {
    const storage = new MemoryStorage<string, CacheStat>()
    storage.set('a', createStat(3))
    const getEntries = vi.spyOn(storage, 'getEntries')
    const stats = new CacheStats({ storage })
    expect(getEntries).toHaveBeenCalledTimes(0)
    await Promise.all([
      stats.getTotalSize(),
      stats.get('a'),
      stats.set('b', createStat(5)),
    ])
    await test(stats, [
      ['a', createStat(3)],
      ['b', createStat(5)],
    ])
    expect(getEntries).toHaveBeenCalledTimes(1)
  })

  it('the storage keeps the stats in the form that the converter gives', async () => {
    async function testConverter(converter: ConverterAsync<CacheStat, string>) {
      const storage = new MemoryStorage<string, string>()
      storage.set('a', JSON.stringify(createStat(3)))
      storage.set('b', JSON.stringify(createStat(4)))
      const stats = new CacheStats({ storage, converter })
      await stats.set('b', createStat(5))
      await test(stats, [
        ['a', createStat(3)],
        ['b', createStat(5)],
      ])
      expect(storage.get('b')).toBe(JSON.stringify(createStat(5)))
    }

    await testConverter({
      to: stat => JSON.stringify(stat),
      from: text => JSON.parse(text) as CacheStat,
    })
    await testConverter({
      to: async stat => {
        await delay(1)
        return JSON.stringify(stat)
      },
      from: async text => {
        await delay(1)
        return JSON.parse(text) as CacheStat
      },
    })
  })

  it('the last of several calls of set at the same time counts', async () => {
    const stats = new CacheStats({
      storage: new MemoryStorage<string, CacheStat>(),
    })
    await Promise.all([
      stats.set('a', createStat(3)),
      stats.set('b', createStat(4)),
      stats.set('a', createStat(5)),
    ])
    await test(stats, [
      ['a', createStat(5)],
      ['b', createStat(4)],
    ])
  })

  it('after a failed load, the next call loads the stats again', async () => {
    const storage = new MemoryStorage<string, CacheStat>()
    storage.set('a', createStat(3))
    const errorStorage = new Error('storage')
    vi.spyOn(storage, 'getEntries').mockImplementationOnce(() => {
      throw errorStorage
    })
    const errorThrown = new Error('thrown by the converter')
    const errorRejected = new Error('rejected by the converter')
    const from = vi
      .fn((stat: CacheStat): PromiseOrValue<CacheStat> => stat)
      .mockImplementationOnce(() => {
        throw errorThrown
      })
      .mockRejectedValueOnce(errorRejected)
    const stats = new CacheStats({
      storage,
      converter: { to: stat => stat, from },
    })
    for (const error of [errorStorage, errorThrown, errorRejected]) {
      const calls = [stats.getTotalSize(), stats.get('a')]
      await expect(Promise.allSettled(calls)).resolves.toEqual([
        { status: 'rejected', reason: error },
        { status: 'rejected', reason: error },
      ])
    }
    await test(stats, [['a', createStat(3)]])
  })

  it('a failed write to the storage leaves the stats as they are', async () => {
    const storage = new MemoryStorage<string, CacheStat>()
    storage.set('a', createStat(3))
    const error = new Error('storage')
    vi.spyOn(storage, 'set').mockImplementationOnce(() => {
      throw error
    })
    vi.spyOn(storage, 'delete').mockImplementationOnce(() => {
      throw error
    })
    const stats = new CacheStats({ storage })
    await expect(stats.set('a', createStat(5))).rejects.toBe(error)
    await expect(stats.set('a', null)).rejects.toBe(error)
    await test(stats, [['a', createStat(3)]])
  })
})
