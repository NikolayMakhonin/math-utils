import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { TIMEOUT_MAXIMUM } from 'src/common/time/clock-time'

describe('delayOnErrorCall', () => {
  // The module keeps the time and the promise of its delay for its whole life.
  // Each test imports it anew, so that no test sees the state of another
  let delayOnError: typeof import('./delayOnError')

  beforeEach(async () => {
    vi.resetModules()
    delayOnError = await import('./delayOnError')
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('waits the time of the environment variable DELAY_ON_ERROR', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.stubEnv('DELAY_ON_ERROR', '10')
    const promise = delayOnError.delayOnErrorCall()
    expect(promise).toBeInstanceOf(Promise)
    await promise
  })

  it('reads the whole text of DELAY_ON_ERROR as a number', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    vi.stubEnv('DELAY_ON_ERROR', '1e1')
    await delayOnError.delayOnErrorCall()
    expect(log).toHaveBeenCalledWith(
      '[test][delayOnError] Delay on error: 10 ms',
    )
  })

  it('logs a DELAY_ON_ERROR that is not a number and starts no delay', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv('DELAY_ON_ERROR', '30s')
    expect(delayOnError.delayOnErrorCall()).toBeUndefined()
    expect(error).toHaveBeenCalledTimes(1)
  })

  it('logs a time above TIMEOUT_MAXIMUM without a throw, and starts a delay of TIMEOUT_MAXIMUM', () => {
    vi.useFakeTimers()
    vi.spyOn(console, 'log').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubEnv('DELAY_ON_ERROR', String(TIMEOUT_MAXIMUM + 1))
    expect(delayOnError.delayOnErrorCall()).toBeUndefined()
    expect(error).toHaveBeenCalledTimes(1)
    vi.stubEnv('DELAY_ON_ERROR', String(TIMEOUT_MAXIMUM))
    expect(delayOnError.delayOnErrorCall()).toBeInstanceOf(Promise)
  })

  it('starts no delay without a time and for a time of 0 or less', () => {
    for (const time of [undefined, '', '0', '-5']) {
      vi.stubEnv('DELAY_ON_ERROR', time)
      expect(delayOnError.delayOnErrorCall()).toBeUndefined()
    }
  })

  it('a process has one delay, whose promise delayOnErrorWait gives too', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
    expect(delayOnError.delayOnErrorWait()).toBeNull()
    delayOnError.delayOnErrorSet(1)
    const promise = delayOnError.delayOnErrorCall()
    expect(promise).toBeInstanceOf(Promise)
    expect(delayOnError.delayOnErrorCall()).toBe(promise)
    expect(delayOnError.delayOnErrorWait()).toBe(promise)

    await promise
    delayOnError.delayOnErrorSet(2)
    expect(delayOnError.delayOnErrorCall()).toBe(promise)
  })

  it('delayOnErrorSet(0) turns the delay of DELAY_ON_ERROR off', () => {
    vi.stubEnv('DELAY_ON_ERROR', '10')
    delayOnError.delayOnErrorSet(0)
    expect(delayOnError.delayOnErrorCall()).toBeUndefined()
  })
})
