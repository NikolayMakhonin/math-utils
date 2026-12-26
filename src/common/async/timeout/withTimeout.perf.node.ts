import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformanceAsync } from 'rdtsc/node'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { ClockMock } from 'src/common/time/clock'
import { withTimeout } from './withTimeout'

describe('withTimeout perf', () => {
  // The function calcPerformanceAsync adds the time of an await to each measured function. So each measured function
  // makes many calls, beside which this time is small
  const CALLS_COUNT = 100

  it('calls without a timeout, calls that end in time, and calls whose timeout passes', async () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = withTimeout
    // The time of the mock passes at once, so the numbers hold no waiting
    const clock = new ClockMock()
    const { signal: abortSignal } = new AbortControllerFast()
    const argsWithoutTimeout = { abortSignal }
    const args = { abortSignal, timeout: 1, clock }
    const promises: Promise<unknown>[] = []
    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            promises[i] = target(() => i, argsWithoutTimeout)
          }
          await Promise.all(promises)
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            promises[i] = target(() => i, args)
          }
          await Promise.all(promises)
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            promises[i] = target(() => new Promise(() => {}), args)
          }
          clock.time.addValue(1)
          await Promise.allSettled(promises)
        },
      ],
    })
    console.log(
      '[test][withTimeout] measured calls without a timeout, in time, and too late' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [101832 +/- 8095, 170931 +/- 10857, 3910696 +/- 277299]
    // gc.allocatedBytes.absoluteDiff: [155280 +/- 0, 234213 +/- 8032, 433403 +/- 8078]
  })
})
