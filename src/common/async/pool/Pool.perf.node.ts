import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance, calcPerformanceAsync } from 'rdtsc/node'
import { Pool, poolWait } from './Pool'

describe('Pool perf', () => {
  // The time is measured in steps of a counter, and calcPerformanceAsync adds the time of an await to each measured
  // function. Each measured function makes many calls, beside which a step and an await are short
  const CALLS_COUNT = 100

  it('a new pool, a hold with its release, and a hold that fails', () => {
    // One slot stays held, because an empty pool would hold any count without a look at its free slots
    const pool = new Pool(10)
    pool.hold(1)
    const poolFull = new Pool(1)
    poolFull.hold(1)
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += new Pool(i).heldCountMax
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            pool.hold(1)
            sum += pool.release(1)
          }
          return sum
        },
        () => {
          let count = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            if (poolFull.hold(1)) {
              count++
            }
          }
          return count
        },
      ],
    })
    console.log(
      '[test][Pool] measured a new pool, a hold with its release, and a hold that fails' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [2583 +/- 39, 5049 +/- 0, 2646 +/- 0]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 0 +/- 0]
  })

  it('poolWait on a free pool, and for a slot that the call before it holds', async () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = poolWait
    const pool = new Pool(1)
    async function waitAndRelease() {
      await target({ pool, count: 1, hold: true })
      pool.release(1)
    }
    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            await waitAndRelease()
          }
        },
        async () => {
          const promises: Promise<void>[] = []
          for (let i = 0; i < CALLS_COUNT; i++) {
            promises.push(waitAndRelease())
          }
          await Promise.all(promises)
        },
      ],
    })
    console.log(
      '[test][Pool] measured poolWait on a free pool, and for a slot that the call before it holds' +
        `\nresult:\n${inspect(result, { depth: null })}\nheldCount: ${pool.heldCount}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [116344 +/- 3437, 107247 +/- 6242]
    // gc.allocatedBytes.absoluteDiff: [267576 +/- 0, 183184 +/- 0]
  })
})
