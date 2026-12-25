import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance, calcPerformanceAsync } from 'rdtsc/node'
import { Lazy, LazyWithId } from './lazy'

describe('lazy perf', () => {
  // The time is measured in steps of a counter, and calcPerformanceAsync adds the time of an await to each measured
  // function. Each measured function makes many calls, beside which a step and an await are short
  const CALLS_COUNT = 100
  const IDS_COUNT = 16

  it('Lazy: a kept number, a kept object, a value that is not kept, set, a new instance', () => {
    // Vitest turns an import into a getter that every use reads, while the bundle uses the class directly
    const LazyClass = Lazy
    const object = { value: 1 }
    const kept = new Lazy({ func: () => 1, persistValue: true })
    const keptObject = new Lazy({ func: () => object, persistValue: true })
    const notKept = new Lazy({ func: () => 1 })
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += kept.run() as number
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += (keptObject.run() as typeof object).value
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += notKept.run() as number
          }
          return sum
        },
        // A call of the method set, and the run after it
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            kept.set(i)
            sum += kept.run() as number
          }
          return sum
        },
        // A new instance and its first run
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += new LazyClass({
              func: () => i,
              persistValue: true,
            }).run() as number
          }
          return sum
        },
      ],
    })
    console.log(
      '[test][lazy] measured the values of Lazy' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [378 +/- 67, 513 +/- 67, 5382 +/- 471, 3294 +/- 268, 9605 +/- 1403]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 21640 +/- 0]
  })

  it('LazyWithId: a kept number, a kept object, a value that is not kept, set', () => {
    const object = { value: 1 }
    const kept = new LazyWithId<number, number>({
      func: id => id,
      persistValue: true,
    })
    const keptObject = new LazyWithId<number, typeof object>({
      func: () => object,
      persistValue: true,
    })
    const notKept = new LazyWithId<number, number>({ func: id => id })
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += kept.run(i % IDS_COUNT) as number
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += (keptObject.run(i % IDS_COUNT) as typeof object).value
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += notKept.run(i % IDS_COUNT) as number
          }
          return sum
        },
        // A call of the method set, and the run after it
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            kept.set(i % IDS_COUNT, i)
            sum += kept.run(i % IDS_COUNT) as number
          }
          return sum
        },
      ],
    })
    console.log(
      '[test][lazy] measured the values of LazyWithId' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [1638 +/- 102, 2304 +/- 140, 6399 +/- 335, 6498 +/- 369]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0]
  })

  it('awaited promises that are not kept', async () => {
    // All calls can use the same settled promise, because it does not store the handlers of a call
    const resolved = Promise.resolve(1)
    const lazy = new Lazy({ func: () => resolved })
    const lazyWithId = new LazyWithId<number, number>({ func: () => resolved })
    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        async () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += await lazy.run()
          }
          return sum
        },
        async () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += await lazyWithId.run(i % IDS_COUNT)
          }
          return sum
        },
      ],
    })
    console.log(
      '[test][lazy] measured awaited promises that are not kept' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [36024 +/- 3231, 57102 +/- 2207]
    // gc.allocatedBytes.absoluteDiff: [47360 +/- 0, 47368 +/- 0]
  })
})
