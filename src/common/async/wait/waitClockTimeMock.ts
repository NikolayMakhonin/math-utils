import type { IAbortSignalFast } from '@flemist/abort-controller-fast'
import { EMPTY_FUNC } from 'src/common/constants'
import { promiseToAbortSignal } from 'src/common/async/abort/promiseToAbortSignal'
import { isPromiseLike } from 'src/common/async/promise/isPromiseLike'
import { min } from 'src/common/number/minMax'
import type { ClockTimeMock } from 'src/common/time/clock-time'
import { waitMicrotasks } from './waitMicrotasks'

export type WaitClockTimeMockOptions = {
  /**
   * The longest time that the clock goes on from the call, a finite number of milliseconds. The wait ends then, but
   * with a promise that is still pending it goes on until the promise settles, while the clock stands still.
   * Default: no limit
   */
  timeout?: null | number
  /**
   * What runs before each step of the clock:
   * - null, the default - every microtask, because the wait lets a macrotask run
   * - an integer >= 1 - the microtasks that run during this number of `await Promise.resolve().then(...)`. It is
   *   faster, but macrotasks, such as input and output or the timeout of a test, run only when no timer of the clock is
   *   left
   */
  awaitsPerIteration?: null | number
}

/**
 * Lets the time of the clock pass until none of its timers is left, without waiting for real time: it moves the clock
 * to each next timer and lets microtasks run before each step, as awaitsPerIteration sets. Timers that are due at the
 * same time run in one step, without microtasks between them, unlike the timers of a platform.
 * With a promise, it ends when the promise settles, and settles as the promise does.
 * With an abort signal, it resolves when the signal aborts
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Without this default, a promise typed any would give unknown, which a typed variable of a caller does not take
export async function waitClockTimeMock<T = any>(
  clockTimeMock: ClockTimeMock,
  promise: PromiseLike<T>,
  options?: null | WaitClockTimeMockOptions,
): Promise<T>
export async function waitClockTimeMock(
  clockTimeMock: ClockTimeMock,
  abortSignal?: null | IAbortSignalFast,
  options?: null | WaitClockTimeMockOptions,
): Promise<void>
// eslint-disable-next-line complexity, sonarjs/cognitive-complexity -- With the wait before a step in an async function of its own, a wait over 8 timers with awaitsPerIteration took 33 to 42% longer
export async function waitClockTimeMock(
  clockTimeMock: ClockTimeMock,
  abortSignalOrPromise?: null | IAbortSignalFast | PromiseLike<unknown>,
  options?: null | WaitClockTimeMockOptions,
): Promise<unknown> {
  checkOptions(options)

  let promise: PromiseLike<unknown> | undefined
  let abortSignal: IAbortSignalFast | null | undefined
  if (isPromiseLike(abortSignalOrPromise)) {
    promise = abortSignalOrPromise
    abortSignal = promiseToAbortSignal(abortSignalOrPromise)
  } else {
    abortSignal = abortSignalOrPromise
  }

  const awaitsPerIteration = options?.awaitsPerIteration
  const timeEnd =
    options?.timeout == null ? null : clockTimeMock.value() + options.timeout
  let isClockIdle = false
  /* eslint-disable no-await-in-loop -- Each step of the clock waits for the code that the step before it started */
  while (true) {
    if (awaitsPerIteration == null || isClockIdle) {
      // It rejects only when the signal aborts, which the check below sees
      await waitMicrotasks(abortSignal).catch(EMPTY_FUNC)
    } else {
      for (let i = 0; i < awaitsPerIteration && !abortSignal?.aborted; i++) {
        await Promise.resolve().then(EMPTY_FUNC)
      }
    }

    const { timeNextQueued } = clockTimeMock
    if (
      abortSignal?.aborted ||
      (timeEnd != null && clockTimeMock.value() >= timeEnd) ||
      (timeNextQueued == null && promise == null)
    ) {
      return promise
    }

    const timeNext = min(timeNextQueued, timeEnd)
    if (timeNext != null) {
      clockTimeMock.setValue(timeNext)
    }
    // Without a time to go to, the promise waits for something other than the clock, such as input and output. Only a
    // macrotask lets that happen, and lets the timeout of a test end a promise that never settles
    isClockIdle = timeNext == null
  }
  /* eslint-enable no-await-in-loop */
}

function checkOptions(options: undefined | null | WaitClockTimeMockOptions) {
  const { awaitsPerIteration, timeout } = options ?? {}
  // Without an await, the loop would let no other code run and could never end
  if (
    awaitsPerIteration != null &&
    !(Number.isInteger(awaitsPerIteration) && awaitsPerIteration >= 1)
  ) {
    throw new Error(
      `[waitClockTimeMock] awaitsPerIteration (${awaitsPerIteration}) should be an integer >= 1`,
    )
  }
  if (timeout != null && !Number.isFinite(timeout)) {
    throw new Error(
      `[waitClockTimeMock] timeout (${timeout}) should be a finite number`,
    )
  }
}
