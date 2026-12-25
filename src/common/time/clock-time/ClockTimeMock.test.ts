import { describe, it, expect } from 'vitest'
import { EMPTY_FUNC } from 'src/common/constants'
import { ClockTimeMock } from './ClockTimeMock'
import { TIMEOUT_MAXIMUM } from './contracts'

describe('ClockTimeMock', () => {
  it('base', () => {
    const clockTimeMock = new ClockTimeMock()
    const events: string[] = []
    function addTimer(name: string, timeout: number) {
      return clockTimeMock.setTimeout(() => {
        events.push(`${name} at ${clockTimeMock.value()}`)
      }, timeout)
    }
    expect(clockTimeMock.value()).toBe(1)
    expect(clockTimeMock.queueSize).toBe(0)
    expect(clockTimeMock.timeNextQueued).toBeNull()

    addTimer('last', 3)
    addTimer('first', 1)
    const handle = addTimer('cleared', 1)
    addTimer('second', 1)
    clockTimeMock.clearTimeout(handle)
    expect(clockTimeMock.queueSize).toBe(3)
    expect(clockTimeMock.timeNextQueued).toBe(2)

    clockTimeMock.addValue(2)
    expect(events).toEqual(['first at 2', 'second at 2'])
    expect(clockTimeMock.value()).toBe(3)
    expect(clockTimeMock.timeNextQueued).toBe(4)

    clockTimeMock.setValue(4)
    expect(events).toEqual(['first at 2', 'second at 2', 'last at 4'])
    expect(clockTimeMock.queueSize).toBe(0)
  })

  it('timers that are due at the same time run in the order in which they were set', () => {
    const clockTimeMock = new ClockTimeMock()
    const timers = Array.from({ length: 10 }, (_, i) => i)
    const order: number[] = []
    timers.forEach(i => {
      clockTimeMock.setTimeout(() => {
        order.push(i)
      }, timers.length - i)
      clockTimeMock.addValue(1)
    })
    expect(order).toEqual(timers)
  })

  it('a timer that a handler creates during setValue runs in the same call if it is due by the new time', () => {
    const clockTimeMock = new ClockTimeMock()
    const times: number[] = []
    function handler() {
      times.push(clockTimeMock.value())
      clockTimeMock.setTimeout(handler, 2)
    }
    clockTimeMock.setTimeout(handler, 1)
    clockTimeMock.setValue(7)
    expect(times).toEqual([2, 4, 6])
    expect(clockTimeMock.timeNextQueued).toBe(8)
  })

  it('valueUnique', () => {
    const clockTimeMock = new ClockTimeMock()
    expect(clockTimeMock.valueUnique()).toBe(2)
    expect(clockTimeMock.valueUnique()).toBe(3)
    clockTimeMock.setValue(2)
    expect(clockTimeMock.valueUnique()).toBe(4)
    clockTimeMock.setValue(10)
    expect(clockTimeMock.valueUnique()).toBe(11)
    expect(clockTimeMock.value()).toBe(10)
  })

  it('a timeout below 0 runs the timer at the current time', () => {
    const clockTimeMock = new ClockTimeMock()
    clockTimeMock.addValue(10)
    const times: number[] = []
    clockTimeMock.setTimeout(() => {
      times.push(clockTimeMock.value())
    }, -5)
    clockTimeMock.addValue(0)
    expect(times).toEqual([11])
    expect(clockTimeMock.value()).toBe(11)
  })

  it('a timeout of TIMEOUT_MAXIMUM runs the timer after that time', () => {
    const clockTimeMock = new ClockTimeMock()
    let hasRun = false
    clockTimeMock.setTimeout(() => {
      hasRun = true
    }, TIMEOUT_MAXIMUM)
    clockTimeMock.addValue(TIMEOUT_MAXIMUM - 1)
    expect(hasRun).toBe(false)
    clockTimeMock.addValue(1)
    expect(hasRun).toBe(true)
  })

  it('clearTimeout ignores null, undefined, and a timer that has run', () => {
    const clockTimeMock = new ClockTimeMock()
    let runsCount = 0
    function handler() {
      runsCount++
    }
    const handle = clockTimeMock.setTimeout(handler, 1)
    clockTimeMock.setTimeout(handler, 2)
    clockTimeMock.addValue(1)
    clockTimeMock.clearTimeout(handle)
    clockTimeMock.clearTimeout(null)
    clockTimeMock.clearTimeout(undefined)
    expect(clockTimeMock.queueSize).toBe(1)
    clockTimeMock.addValue(1)
    expect(runsCount).toBe(2)
  })

  it('if a timer moves the time further than setValue has to, setValue does not move it back', () => {
    const clockTimeMock = new ClockTimeMock()
    const times: number[] = []
    clockTimeMock.setTimeout(() => {
      clockTimeMock.addValue(10)
    }, 5)
    clockTimeMock.setTimeout(() => {
      times.push(clockTimeMock.value())
    }, 12)
    clockTimeMock.setValue(7)
    expect(times).toEqual([13])
    expect(clockTimeMock.value()).toBe(16)
  })

  it('errors', () => {
    const clockTimeMock = new ClockTimeMock()
    let hasRun = false
    clockTimeMock.setTimeout(() => {
      hasRun = true
    }, 5)
    for (const time of [0, NaN, Infinity]) {
      const error = new Error(
        `[ClockTimeMock][setValue] time (${time}) should be a finite number >= value() (1)`,
      )
      expect(() => {
        clockTimeMock.setValue(time)
      }).toThrow(error)
      expect(() => {
        clockTimeMock.addValue(time - 1)
      }).toThrow(error)
    }
    for (const timeout of [NaN, Infinity, TIMEOUT_MAXIMUM + 1]) {
      expect(() => clockTimeMock.setTimeout(EMPTY_FUNC, timeout)).toThrow(
        new RangeError(
          `[ClockTimeMock][setTimeout] timeout (${timeout}) should be <= 2147483647`,
        ),
      )
    }
    // The calls that threw have run no timer, added none, and not changed value()
    expect(hasRun).toBe(false)
    expect(clockTimeMock.queueSize).toBe(1)
    expect(clockTimeMock.value()).toBe(1)
  })
})
