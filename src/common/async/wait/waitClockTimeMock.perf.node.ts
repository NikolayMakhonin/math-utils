import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformanceAsync } from 'rdtsc/node'
import { ClockTimeMock } from 'src/common/time/clock-time'
import {
  type WaitClockTimeMockOptions,
  waitClockTimeMock,
} from './waitClockTimeMock'

describe('waitClockTimeMock perf', () => {
  // The function calcPerformanceAsync adds the time of an await to each measured function. So each measured function
  // makes several waits, beside which this time is small
  const CALLS_COUNT = 10
  const TIMERS_COUNT = 8
  const MACROTASKS = { awaitsPerIteration: null }
  const AWAITS = { awaitsPerIteration: 1 }

  it('waits over timers, for a promise, and without timers', async () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = waitClockTimeMock
    const clockTimeMock = new ClockTimeMock()
    let runsCount = 0
    function onTimer() {
      runsCount++
    }
    function setTimers(timersCount: number) {
      for (let i = 1; i <= timersCount; i++) {
        clockTimeMock.setTimeout(onTimer, i)
      }
    }

    function createWaits(
      timersCount: number,
      options: WaitClockTimeMockOptions,
    ) {
      return async () => {
        for (let i = 0; i < CALLS_COUNT; i++) {
          setTimers(timersCount)
          await target(clockTimeMock, null, options)
        }
      }
    }

    // The last timer resolves the promise
    function createWaitsForPromise(options: WaitClockTimeMockOptions) {
      return async () => {
        for (let i = 0; i < CALLS_COUNT; i++) {
          setTimers(TIMERS_COUNT - 1)
          const promise = new Promise<void>(resolve => {
            clockTimeMock.setTimeout(resolve, TIMERS_COUNT)
          })
          await target(clockTimeMock, promise, options)
        }
      }
    }

    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createWaits(TIMERS_COUNT, MACROTASKS),
        createWaits(TIMERS_COUNT, AWAITS),
        createWaitsForPromise(MACROTASKS),
        createWaitsForPromise(AWAITS),
        createWaits(0, MACROTASKS),
        createWaits(0, AWAITS),
      ],
    })
    console.log(
      '[test][waitClockTimeMock] measured 8 timers, a promise, and no timers' +
        ', each through macrotasks and with 1 await per step' +
        `\nresult:\n${inspect(result, { depth: null })}\nrunsCount: ${runsCount}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [491261 +/- 5219, 42953 +/- 1039, 695716 +/- 77428, 122083 +/- 18293, 60277 +/- 874,
    // 4991 +/- 118]
    // gc.allocatedBytes.absoluteDiff: [95360 +/- 0, 44240 +/- 0, 177640 +/- 0, 54360 +/- 0, 14080 +/- 0, 8400 +/- 0]
  })
})
