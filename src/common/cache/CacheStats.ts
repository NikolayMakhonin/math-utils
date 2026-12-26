import type { CacheStat, ICacheStats, IStorageDb } from './types'
import type { ConverterAsync } from 'src/common/converter'
import { isPromiseLike } from 'src/common/async/promise/isPromiseLike'

export type CacheStatOptions<Key, Stat extends CacheStat, StatStored> = {
  storage: IStorageDb<Key, StatStored>
  /** Gives the form in which the storage keeps the stats. Default: the storage keeps them as they are */
  converter?: null | ConverterAsync<Stat, StatStored>
}

/**
 * Keeps the stats of a cache in a storage. The first call of a method reads all stats of the storage into memory. If
 * this read fails, the call fails with the same error, and the next call reads the storage again. After a successful
 * read, changes that other code makes in the storage have no effect here
 */
export class CacheStats<
  Key,
  Stat extends CacheStat,
  StatStored,
> implements ICacheStats<Key, Stat> {
  readonly #options: CacheStatOptions<Key, Stat, StatStored>
  #stats: Promise<StatsLoaded<Key, Stat>> | null = null

  constructor(options: CacheStatOptions<Key, Stat, StatStored>) {
    this.#options = options
  }

  getTotalSize(): Promise<number> {
    return this.#load().then(stats => stats.totalSize)
  }

  get(key: Key): Promise<Stat | null> {
    return this.#load().then(stats => stats.entries.get(key) ?? null)
  }

  async set(key: Key, statNew: Stat | null | undefined): Promise<void> {
    const { storage, converter } = this.#options
    const stats = await this.#load()
    // The old size is read after the storage has the change, because another call can replace the stat in the meantime
    if (statNew == null) {
      await storage.delete(key)
      stats.totalSize -= stats.entries.get(key)?.size ?? 0
      stats.entries.delete(key)
    } else {
      const statStored = converter
        ? await converter.to(statNew)
        : (statNew as unknown as StatStored)
      await storage.set(key, statStored)
      stats.totalSize += statNew.size - (stats.entries.get(key)?.size ?? 0)
      stats.entries.set(key, statNew)
    }
  }

  getEntries(): Promise<ReadonlyMap<Key, Stat>> {
    return this.#load().then(stats => stats.entries)
  }

  #load(): Promise<StatsLoaded<Key, Stat>> {
    this.#stats ??= loadStats(this.#options).catch((error: unknown) => {
      // The error can be a temporary one, so the next call loads the stats again
      this.#stats = null
      throw error
    })
    return this.#stats
  }
}

type StatsLoaded<Key, Stat> = {
  readonly entries: Map<Key, Stat>
  totalSize: number
}

async function loadStats<Key, Stat extends CacheStat, StatStored>({
  storage,
  converter,
}: CacheStatOptions<Key, Stat, StatStored>): Promise<StatsLoaded<Key, Stat>> {
  const stats: StatsLoaded<Key, Stat> = { entries: new Map(), totalSize: 0 }
  function addStat(key: Key, stat: Stat): void {
    stats.entries.set(key, stat)
    stats.totalSize += stat.size
  }

  const promises: Promise<void>[] = []
  const entriesStored = await storage.getEntries()
  entriesStored.forEach((statStored, key) => {
    const stat = converter
      ? converter.from(statStored)
      : (statStored as unknown as Stat)
    if (isPromiseLike(stat)) {
      promises.push(
        stat.then(o => {
          addStat(key, o)
        }),
      )
    } else {
      // With a promise for these stats too, the load took 2.6 to 3.6 times as long in Node.js 22
      addStat(key, stat)
    }
  })
  await Promise.all(promises)
  return stats
}
