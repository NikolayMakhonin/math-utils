import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformanceAsync } from 'rdtsc/node'
import { CacheStats } from './CacheStats'
import { MemoryStorage } from './MemoryStorage'
import type { CacheStat } from './types'

describe('CacheStats perf', () => {
  // The function calcPerformanceAsync adds the time of an await to each measured function. So each measured function
  // makes many calls or loads many stats, beside which this time is small
  const STATS_COUNT = 100

  function createStat(index: number): CacheStat {
    return { dateModified: index, dateUsed: index + 1, size: index % 10 }
  }

  it('get, set, and getTotalSize after the load, and the load', async () => {
    const storage = new MemoryStorage<string, CacheStat>()
    const keys: string[] = []
    const statsNew: CacheStat[] = []
    for (let i = 0; i < STATS_COUNT; i++) {
      keys.push(`key-${i}`)
      statsNew.push(createStat(i))
      storage.set(keys[i], createStat(i))
    }
    const stats = new CacheStats({ storage })
    // The test puts the result of each call here, so that the engine cannot skip the work of a call
    let output: unknown = null
    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        async () => {
          for (let i = 0; i < STATS_COUNT; i++) {
            output = await stats.get(keys[i])
          }
        },
        async () => {
          for (let i = 0; i < STATS_COUNT; i++) {
            await stats.set(keys[i], statsNew[i])
          }
        },
        async () => {
          for (let i = 0; i < STATS_COUNT; i++) {
            output = await stats.getTotalSize()
          }
        },
        // The first call of a method loads all stats of the storage
        async () => {
          output = await new CacheStats({ storage }).getTotalSize()
        },
      ],
    })
    console.log(
      '[test][CacheStats] measured get, set, and getTotalSize after the load, and the load' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [26941 +/- 995, 47004 +/- 1673, 18440 +/- 285, 25962 +/- 257]
    // gc.allocatedBytes.absoluteDiff: [43352 +/- 0, 94560 +/- 0, 39352 +/- 0, 20912 +/- 0]
  })
})
