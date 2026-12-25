import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { ClockDateReal } from './ClockDateReal'

describe('ClockDateReal perf', () => {
  // One call lasts only a few steps of the counter that measures the time, so each measured function makes many calls
  const CALLS_COUNT = 100

  it('the dates before and after an update, and an update', () => {
    // This clock gets no update, so its value() is Date.now()
    const clockNotUpdated = new ClockDateReal()
    const clock = new ClockDateReal()
    clock.updateOffset(1234, Date.now())
    const clockUpdated = new ClockDateReal()

    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += clockNotUpdated.value()
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += clock.value()
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += clock.valueUnique()
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += clock.offset!
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += clock.dateMinimum!
          }
          return sum
        },
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            clockUpdated.updateOffset(i, null)
          }
          return clockUpdated.value()
        },
      ],
    })
    console.log(
      '[test][ClockDateReal] measured the dates and the update' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [30050 +/- 5339, 65212 +/- 5130, 68182 +/- 5423, 100652 +/- 7719, 31876 +/- 2948,
    // 101679 +/- 7394]
    // gc.allocatedBytes.absoluteDiff: [1616 +/- 0, 3211 +/- 23, 3216 +/- 0, 4800 +/- 0, 3216 +/- 0, 6448 +/- 0]
  })
})
