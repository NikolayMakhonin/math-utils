import type { IAbortSignalFast } from '@flemist/abort-controller-fast'
import { EMPTY_FUNC } from 'src/common/constants'
import { promiseToAbortSignal } from 'src/common/async/abort/promiseToAbortSignal'
import { isPromiseLike } from 'src/common/async/promise/isPromiseLike'
import { min } from 'src/common/number/minMax'
import type { ClockTimeMock } from 'src/common/time/clock-time'
import { waitMicrotasks } from './waitMicrotasks'

export type WaitClockTimeMockOptions = {
  /**
   * How many milliseconds the clock moves at most, a finite number. When it has moved so far, it stops, and the wait
   * ends. But if a promise is given and is still pending then, the wait goes on until the promise settles, while the
   * clock stands still. Default: no limit
   */
  timeout?: null | number
  /**
   * How long the wait lets other code run before each step of the clock.
   * With null, the default, it waits for a later macrotask, so all microtasks run before the step.
   * With an integer >= 1, it makes this number of `await Promise.resolve().then(...)`. That is faster, but microtasks
   * that need more time run after the step. And macrotasks, such as input and output or the timeout of a test, run only
   * when the clock has no timer left
   */
  awaitsPerIteration?: null | number
}

/**
 * Moves the clock from one timer to the next until no timer is left, without waiting for real time. Before each step,
 * it lets other code run, as awaitsPerIteration sets.
 * If a promise is given, the wait ends when this promise settles, and settles in the same way.
 * If an abort signal is given, the wait also ends when the signal aborts, and resolves.
 * All timers that are due at one time run in one step. No microtask runs between them, while a browser and Node.js run
 * the microtasks after each timer
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Without this default, a promise of the type `any` would give a result of the type `unknown`, which does not fit a typed variable of the caller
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
    // If the clock has no time to move to, the promise waits for something else, such as input and output. This happens
    // only in macrotasks, so the next wait has to let them run. The timeout of a test needs them too, if the promise
    // never settles
    isClockIdle = timeNext == null
  }
  /* eslint-enable no-await-in-loop */
}

function checkOptions(options: undefined | null | WaitClockTimeMockOptions) {
  const { awaitsPerIteration, timeout } = options ?? {}
  // With 0, the loop of waitClockTimeMock would have no await. It would let no other code run and could never end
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
