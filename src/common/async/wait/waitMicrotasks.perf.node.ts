import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformanceAsync } from 'rdtsc/node'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { EMPTY_FUNC } from 'src/common/constants'
import { waitMicrotasks } from './waitMicrotasks'

describe('waitMicrotasks perf', () => {
  // The function calcPerformanceAsync awaits each measured function, so each measured function makes many waits,
  // against which that await is small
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
          // These calls end before their macrotasks, which would pile up without a wait that lets them run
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
            // A new promise, because one that stays pending would collect a reaction per call
            await target(new Promise(() => {}))
          }
        },
        // The other way of waitClockTimeMock to let microtasks run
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
    // Best cycles.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [1308942 +/- 929448, 1632690 +/- 744313, 792931 +/- 376435, 588003 +/- 264959, 1507283 +/- 631733,
    // 902502 +/- 529746]
    // Best gc.allocatedBytes.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [81752 +/- 0, 147352 +/- 0, 144968 +/- 0, 122568 +/- 0, 148984 +/- 0, 550664 +/- 0]
  })
})
