import { describe, expect, it } from 'vitest'
import {
  AbortControllerFast,
  type IAbortControllerFast,
} from '@flemist/abort-controller-fast'
import { AbortSignalMock } from 'src/common/test/AbortSignalMock'
import { ClockMock } from 'src/common/time/clock'
import { TIMEOUT_MAXIMUM } from 'src/common/time/clock-time'
import {
  timeoutAbortController,
  type TimeoutArgs,
} from './timeoutAbortController'
import { TimeoutError } from './TimeoutError'

describe('timeoutAbortController', () => {
  function create(args: TimeoutArgs): IAbortControllerFast {
    const abortController = timeoutAbortController(args)
    if (abortController == null) {
      throw new Error('[test] timeoutAbortController returned null')
    }
    return abortController
  }

  it('returns null without a timeout', () => {
    const abortSignal = new AbortSignalMock()
    expect(timeoutAbortController(null)).toBeNull()
    expect(timeoutAbortController(undefined)).toBeNull()
    expect(timeoutAbortController({})).toBeNull()
    expect(timeoutAbortController({ timeout: null })).toBeNull()
    expect(timeoutAbortController({ abortSignal })).toBeNull()
    expect(abortSignal.subscriptionCount).toBe(0)
  })

  it('aborts with a TimeoutError when the timeout passes', () => {
    function test(timeout: number, timeBefore: number | null, time: number) {
      const clock = new ClockMock()
      const { signal } = create({ timeout, clock })
      if (timeBefore != null) {
        clock.time.addValue(timeBefore)
      }
      expect(signal.aborted).toBe(false)
      clock.time.addValue(time)
      expect(signal.aborted).toBe(true)
      expect(signal.reason).toBeInstanceOf(TimeoutError)
      expect(String(signal.reason)).toBe(
        `TimeoutError: [timeoutAbortController] the timeout of ${timeout} ms has passed`,
      )
    }
    test(2, 1, 1)
    test(TIMEOUT_MAXIMUM, TIMEOUT_MAXIMUM - 1, 1)
    test(0, null, 0)
    test(-1, null, 0)
  })

  it('aborts with the reason of abortSignal, also when this signal is aborted already', () => {
    const clock = new ClockMock()
    const abortController = new AbortControllerFast()
    const args = { timeout: 1, abortSignal: abortController.signal, clock }
    const { signal } = create(args)
    expect(signal.aborted).toBe(false)
    abortController.abort('reason')
    expect(signal.reason).toBe('reason')
    expect(create(args).signal.reason).toBe('reason')
    expect(clock.time.queueSize).toBe(0)
  })

  it('leaves no timer and no subscription after its own abort and after the timeout', () => {
    const clock = new ClockMock()
    const abortSignal = new AbortSignalMock()
    function test(end: (abortController: IAbortControllerFast) => void) {
      const abortController = create({ timeout: 1, abortSignal, clock })
      expect(clock.time.queueSize).toBe(1)
      expect(abortSignal.subscriptionCount).toBe(1)
      end(abortController)
      expect(abortController.signal.aborted).toBe(true)
      expect(clock.time.queueSize).toBe(0)
      expect(abortSignal.subscriptionCount).toBe(0)
    }
    test(abortController => {
      abortController.abort('ended')
    })
    test(() => {
      clock.time.addValue(1)
    })
  })

  it('the message names the timeout of the call, also when the caller changes args later', () => {
    const clock = new ClockMock()
    const args = { timeout: 1, clock }
    const { signal } = create(args)
    args.timeout = 5
    clock.time.addValue(1)
    expect(String(signal.reason)).toContain('the timeout of 1 ms')
  })

  it('errors', () => {
    const abortSignal = new AbortSignalMock()
    function test(timeout: number) {
      expect(() => timeoutAbortController({ timeout, abortSignal })).toThrow(
        RangeError,
      )
      expect(abortSignal.subscriptionCount).toBe(0)
    }
    test(NaN)
    test(Infinity)
    test(TIMEOUT_MAXIMUM + 1)
  })
})
