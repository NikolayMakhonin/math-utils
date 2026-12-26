import { describe, it, expect, vi } from 'vitest'
import {
  AbortControllerFast,
  AbortError,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'
import { EMPTY_FUNC } from 'src/common/constants'
import { AbortSignalMock } from 'src/common/test/AbortSignalMock'
import { ClockMock } from 'src/common/time/clock'
import { TIMEOUT_MAXIMUM } from 'src/common/time/clock-time'
import type { TimeoutArgs } from './timeoutAbortController'
import { TimeoutError } from './TimeoutError'
import { withTimeout } from './withTimeout'

describe('withTimeout', () => {
  it('base', async () => {
    expect(await withTimeout(() => 1, null)).toBe(1)
    expect(await withTimeout(() => Promise.resolve(2), { timeout: 1000 })).toBe(
      2,
    )
    await expect(
      withTimeout(() => Promise.reject(new Error('error')), { timeout: 1000 }),
    ).rejects.toThrow('error')
  })

  it('rejects when the timeout passes, also while func ignores the signal', async () => {
    await expect(
      withTimeout(() => new Promise(() => {}), { timeout: 1 }),
    ).rejects.toThrow(TimeoutError)
  })

  it('rejects with the reason of an abort of args.abortSignal, without and with a timeout', async () => {
    async function test(timeout: number | null) {
      const abortController = new AbortControllerFast()
      const result = withTimeout(() => new Promise(() => {}), {
        abortSignal: abortController.signal,
        timeout,
      })
      abortController.abort('reason')
      await expect(result).rejects.toBe('reason')
    }
    await test(null)
    await test(1000)
  })

  it('func gets null, args.abortSignal itself, or with a timeout a signal of the call', async () => {
    const { signal } = new AbortControllerFast()
    function getSignal(abortSignal: IAbortSignalFast | null) {
      return abortSignal
    }
    expect(await withTimeout(getSignal, null)).toBeNull()
    expect(await withTimeout(getSignal, undefined)).toBeNull()
    expect(await withTimeout(getSignal, {})).toBeNull()
    expect(await withTimeout(getSignal, { abortSignal: signal })).toBe(signal)
    expect(
      await withTimeout(getSignal, { abortSignal: signal, timeout: 1000 }),
    ).not.toBe(signal)
    expect(signal.aborted).toBe(false)
  })

  it('the signal of func aborts with the TimeoutError when the timeout passes by clock', async () => {
    const clock = new ClockMock()
    const signals: (IAbortSignalFast | null)[] = []
    const result = withTimeout(
      signal => {
        signals.push(signal)
        return new Promise(() => {})
      },
      { timeout: 2, clock },
    )
    clock.time.addValue(1)
    expect(signals[0]?.aborted).toBe(false)
    clock.time.addValue(1)
    expect(signals[0]?.reason).toBeInstanceOf(TimeoutError)
    await expect(result).rejects.toBe(signals[0]?.reason)
  })

  it('the signal of func aborts with an AbortError when the call ends, and nothing stays behind', async () => {
    const clock = new ClockMock()
    const abortSignal = new AbortSignalMock()
    async function test(func: () => Promise<void>) {
      const signals: (IAbortSignalFast | null)[] = []
      await withTimeout(
        signal => {
          signals.push(signal)
          expect(signal?.aborted).toBe(false)
          return func()
        },
        { timeout: 1, abortSignal, clock },
      ).catch(EMPTY_FUNC)
      expect(signals[0]?.reason).toBeInstanceOf(AbortError)
      expect(String(signals[0]?.reason)).toBe(
        'AbortError: [withTimeout] the call has ended',
      )
      expect(clock.time.queueSize).toBe(0)
      expect(abortSignal.subscriptionCount).toBe(0)
    }
    await test(() => Promise.resolve())
    await test(() => Promise.reject(new Error('error')))
    await test(() => {
      throw new Error('error')
    })
  })

  it('the TimeoutError of another withTimeout inside func passes through', async () => {
    const clock = new ClockMock()
    async function test(args: TimeoutArgs | null) {
      const result = withTimeout(
        () => withTimeout(() => new Promise(() => {}), { timeout: 1, clock }),
        args,
      )
      clock.time.addValue(1)
      await expect(result).rejects.toThrow('the timeout of 1 ms has passed')
    }
    await test({ timeout: 2, clock })
    await test(null)
  })

  it('does not call func when the signal is aborted already or the timeout is not valid', async () => {
    const abortController = new AbortControllerFast()
    abortController.abort('reason')
    const { signal: abortSignal } = abortController
    const func = vi.fn()
    await expect(withTimeout(func, { abortSignal })).rejects.toBe('reason')
    await expect(withTimeout(func, { abortSignal, timeout: 1 })).rejects.toBe(
      'reason',
    )
    await expect(withTimeout(func, { timeout: NaN })).rejects.toThrow(
      RangeError,
    )
    await expect(
      withTimeout(func, { timeout: TIMEOUT_MAXIMUM + 1 }),
    ).rejects.toThrow(RangeError)
    expect(func).not.toHaveBeenCalled()
  })
})
