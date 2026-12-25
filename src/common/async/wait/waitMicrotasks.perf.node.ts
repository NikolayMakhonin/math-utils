import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformanceAsync } from 'rdtsc/node'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { EMPTY_FUNC } from 'src/common/constants'
import { waitMicrotasks } from './waitMicrotasks'

describe('waitMicrotasks perf', () => {
  // The function calcPerformanceAsync adds the time of an await to each measured function. So each measured function
  // makes many waits, beside which this time is small
  const CALLS_COUNT = 100

  it('without arguments, with a signal, and with a promise, against 16 awaits', async () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = waitMicrotasks
    // A signal that never aborts, to which each call subscribes and from which it unsubscribes
    const { signal } = new AbortControllerFast()
    const abortControllerAborted = new AbortControllerFast()
    abortControllerAborted.abort(new Error('abort'))
    const signalAborted = abortControllerAborted.signal
    const promiseResolved = Promise.resolve()
    // A caller can use the error that an aborted wait gives, so the test keeps it
    let output: unknown = null
    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            await target()
          }
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            await target(signal)
          }
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            try {
              await target(signalAborted)
            } catch (error) {
              output = error
            }
          }
          // Each of the calls above ends at once, but the macrotask that it has started is still in the queue. This
          // wait lets all these macrotasks run
          await target()
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            await target(promiseResolved)
          }
          await target()
        },
        async () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            // A new promise for each call, because a pending one would store the handlers of all calls
            await target(new Promise(() => {}))
          }
        },
        // For comparison, the loop that waitClockTimeMock runs in place of waitMicrotasks if awaitsPerIteration is 16
        async () => {
          for (let i = 0, len = CALLS_COUNT * 16; i < len; i++) {
            await Promise.resolve().then(EMPTY_FUNC)
          }
        },
      ],
    })
    console.log(
      '[test][waitMicrotasks] measured no argument, a signal that never aborts, an aborted signal' +
        ', a resolved promise, a pending promise, and 16 awaits' +
        `\nresult:\n${inspect(result, { depth: null })}\noutput: ${typeof output}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [1308942 +/- 929448, 1632690 +/- 744313, 792931 +/- 376435, 588003 +/- 264959,
    // 1507283 +/- 631733, 902502 +/- 529746]
    // gc.allocatedBytes.absoluteDiff: [81752 +/- 0, 147352 +/- 0, 144968 +/- 0, 122568 +/- 0, 148984 +/- 0,
    // 550664 +/- 0]
  })
})
