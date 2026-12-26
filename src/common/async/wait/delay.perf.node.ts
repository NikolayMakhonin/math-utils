import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformanceAsync } from 'rdtsc/node'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { ClockMock } from 'src/common/time/clock'
import { delay } from './delay'

describe('delay perf', () => {
  // The function calcPerformanceAsync adds the time of an await to each measured function. So each measured function
  // makes many calls, beside which this time is small
  const CALLS_COUNT = 100

  it('a delay of 0, delays of 1 ms without and with a signal, and delays that an abort ends', async () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = delay
    // The time of the mock passes at once, so the numbers hold no waiting
    const clock = new ClockMock()
    const { signal } = new AbortControllerFast()
    const promises: Promise<void>[] = []
    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            promises[i] = target(0, signal, clock)
          }
          await Promise.all(promises)
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            promises[i] = target(1, null, clock)
          }
          clock.time.addValue(1)
          await Promise.all(promises)
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            promises[i] = target(1, signal, clock)
          }
          clock.time.addValue(1)
          await Promise.all(promises)
        },
        async () => {
          const abortController = new AbortControllerFast()
          for (let i = 0; i < CALLS_COUNT; i++) {
            promises[i] = target(1, abortController.signal, clock)
          }
          abortController.abort('reason')
          await Promise.allSettled(promises)
        },
      ],
    })
    console.log(
      '[test][delay] measured a delay of 0, delays without and with a signal, and aborted delays' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [20498 +/- 760, 45998 +/- 1102, 72716 +/- 3310, 153889 +/- 1698]
    // gc.allocatedBytes.absoluteDiff: [26416 +/- 0, 71216 +/- 0, 87216 +/- 0, 128712 +/- 0]
  })
})
