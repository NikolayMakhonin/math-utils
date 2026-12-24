import { afterEach, describe, expect, it, vi } from 'vitest'
import { EMPTY_FUNC } from 'src/common/constants'
import { delay } from 'src/common/async/wait/delay'
import { ClockTimeReal, clockTimeReal } from './ClockTimeReal'
import { TIMEOUT_MAXIMUM } from './contracts'

describe('ClockTimeReal', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('value and valueUnique', () => {
    const clockTime = new ClockTimeReal()
    const performanceNow = vi.spyOn(performance, 'now')
    performanceNow.mockReturnValue(10.5)
    expect(clockTime.value()).toBe(10.5)
    expect(clockTime.valueUnique()).toBe(11.5)
    expect(clockTime.valueUnique()).toBe(12.5)
    performanceNow.mockReturnValue(20)
    expect(clockTime.valueUnique()).toBe(21)
    expect(clockTime.value()).toBe(20)
  })

  it('timers run in the order of their timeouts', async () => {
    const order: string[] = []
    await new Promise<void>(resolve => {
      clockTimeReal.setTimeout(() => {
        order.push('20 ms')
        resolve()
      }, 20)
      clockTimeReal.setTimeout(() => {
        order.push('10 ms')
      }, 10)
    })
    expect(order).toEqual(['10 ms', '20 ms'])
  })

  it('clearTimeout stops a timer, and ignores null and undefined', async () => {
    let hasRun = false
    const handle: unknown = clockTimeReal.setTimeout(() => {
      hasRun = true
    }, 10)
    clockTimeReal.clearTimeout(handle)
    clockTimeReal.clearTimeout(null)
    clockTimeReal.clearTimeout(undefined)
    await delay(30)
    expect(hasRun).toBe(false)
  })

  it('a timeout of TIMEOUT_MAXIMUM does not run the timer at once', async () => {
    let hasRun = false
    const handle: unknown = clockTimeReal.setTimeout(() => {
      hasRun = true
    }, TIMEOUT_MAXIMUM)
    await delay(50)
    clockTimeReal.clearTimeout(handle)
    expect(hasRun).toBe(false)
  })

  it('errors', () => {
    for (const timeout of [NaN, Infinity, TIMEOUT_MAXIMUM + 1]) {
      expect(() => {
        clockTimeReal.setTimeout(EMPTY_FUNC, timeout)
      }).toThrow(
        new RangeError(
          `[ClockTimeReal][setTimeout] timeout (${timeout}) should be <= 2147483647`,
        ),
      )
    }
  })
})
