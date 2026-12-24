import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { ClockTimeMock } from './ClockTimeMock'

describe('ClockTimeMock perf', () => {
  // A call lasts a few steps of the counter, so each measured function makes many calls
  const CALLS_COUNT = 100

  it('timers that run, timers that are cleared, and steps without timers', () => {
    const clockTimeMock = new ClockTimeMock()
    let runsCount = 0
    function handler() {
      runsCount++
    }

    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        // A step for each timer
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            clockTimeMock.setTimeout(handler, 10)
            clockTimeMock.addValue(10)
          }
        },
        // One step for all timers
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            clockTimeMock.setTimeout(handler, (i * 7) % 16)
          }
          clockTimeMock.addValue(16)
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            const handle = clockTimeMock.setTimeout(handler, 10)
            clockTimeMock.clearTimeout(handle)
          }
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            clockTimeMock.addValue(1)
          }
        },
      ],
    })
    console.log(
      '[test][ClockTimeMock] measured timers and steps' +
        `\nresult:\n${inspect(result, { depth: null })}\nrunsCount: ${runsCount}\n`,
    )
    // Best cycles.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [7659 +/- 1691, 20511 +/- 2103, 5634 +/- 1256, 1080 +/- 1859]
    // Best gc.allocatedBytes.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [10400 +/- 0, 10400 +/- 0, 10400 +/- 0, 0 +/- 0]
  })
})
