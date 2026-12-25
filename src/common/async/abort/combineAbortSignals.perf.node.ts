import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { combineAbortSignals } from './combineAbortSignals'

describe('combineAbortSignals perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  const SIGNALS_COUNT = 16

  function createSignals() {
    return Array.from(
      { length: SIGNALS_COUNT },
      () => new AbortControllerFast().signal,
    )
  }

  it('a check, operations with and without an abort, and a read during an operation', () => {
    const signals1 = createSignals()
    const signals2 = createSignals()
    let abortsCount = 0
    const callbacks = Array.from({ length: CALLS_COUNT }, () => () => {
      abortsCount++
    })
    const combinedRead = combineAbortSignals(signals1[0], signals2[0])
    combinedRead.subscribe(callbacks[0])
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = combineAbortSignals

    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        // Combined signals that code reads only once, to check for an abort
        () => {
          let count = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            const index = i % SIGNALS_COUNT
            if (!target(signals1[index], signals2[index]).aborted) {
              count++
            }
          }
          return count
        },
        // Operations that end without an abort
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            const index = i % SIGNALS_COUNT
            const combined = target(signals1[index], signals2[index])
            const unsubscribe = combined.subscribe(callbacks[i])
            unsubscribe()
          }
        },
        // Operations that end without an abort too, but all of them run at one time and share one combined signal
        () => {
          const combined = target(signals1[1], signals2[1])
          const unsubscribes = callbacks.map(o => combined.subscribe(o))
          unsubscribes.forEach(o => {
            o()
          })
        },
        // Operations that an abort ends
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            const abortController = new AbortControllerFast()
            target(
              abortController.signal,
              signals2[i % SIGNALS_COUNT],
            ).subscribe(callbacks[i])
            abortController.abort('reason')
          }
        },
        // Checks during an operation
        () => {
          let count = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            if (!combinedRead.aborted) {
              count++
            }
          }
          return count
        },
      ],
    })
    console.log(
      '[test][combineAbortSignals] measured every use of a combined signal' +
        `\nresult:\n${inspect(result, { depth: null })}\nabortsCount: ${abortsCount}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [6591 +/- 1074, 89183 +/- 3372, 18445 +/- 625, 109834 +/- 4238, 1035 +/- 39]
    // gc.allocatedBytes.absoluteDiff: [28000 +/- 0, 116800 +/- 0, 21888 +/- 0, 161600 +/- 0, 0 +/- 0]
  })
})
