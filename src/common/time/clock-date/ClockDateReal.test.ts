import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { ClockTimeMock } from '../clock-time'
import { DATE_JUMP_MINIMUM, ClockDateReal } from './ClockDateReal'

describe('ClockDateReal', () => {
  let dateDevice = 0
  let clockTimeMock: ClockTimeMock

  beforeEach(() => {
    dateDevice = 1_700_000_000_000
    clockTimeMock = new ClockTimeMock()
    vi.spyOn(Date, 'now').mockImplementation(() => dateDevice)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  // Real time passes: Date.now() and clockTimeMock both count it
  function wait(duration: number) {
    dateDevice += duration
    clockTimeMock.addValue(duration)
  }

  function test(
    clockDateReal: ClockDateReal,
    date: number,
    offset: number | null,
    dateMinimum: number | null,
  ) {
    expect(clockDateReal.value()).toBe(date)
    expect(clockDateReal.offset).toBe(offset)
    expect(clockDateReal.dateMinimum).toBe(dateMinimum)
  }

  it('follows Date.now() until the first update, then the elapsed time', () => {
    const clockDateReal = new ClockDateReal({ clockTime: clockTimeMock })
    test(clockDateReal, dateDevice, null, null)
    dateDevice -= 5000
    test(clockDateReal, dateDevice, null, null)
    clockDateReal.updateOffset(500, dateDevice)
    test(clockDateReal, dateDevice + 500, 500, dateDevice)
    wait(1000)
    test(clockDateReal, dateDevice + 500, 500, dateDevice)
  })

  it('counts the elapsed time by performance.now() without the option clockTime', () => {
    let time = 1000
    vi.spyOn(performance, 'now').mockImplementation(() => time)
    const clockDateReal = new ClockDateReal()
    clockDateReal.updateOffset(0, null)
    // Date.now() stands still
    time += 100
    test(clockDateReal, dateDevice + 100, 100, null)
  })

  it('updateOffset sets value() no lower than dateMinimum', () => {
    /** Minimum and expected are given as differences from Date.now() */
    function testOffset(
      offset: number,
      minimum: number | null,
      expected: number,
    ) {
      const clockDateReal = new ClockDateReal({ clockTime: clockTimeMock })
      const dateMinimum = minimum == null ? null : dateDevice + minimum
      clockDateReal.updateOffset(offset, dateMinimum)
      test(clockDateReal, dateDevice + expected, expected, dateMinimum)
    }

    testOffset(500, null, 500)
    testOffset(-500, null, -500)
    testOffset(500, 499, 500)
    testOffset(500, 500, 500)
    testOffset(500, 501, 501)
  })

  it('updateDate keeps value() if it lies inside the range, and otherwise sets it to the middle of the range', () => {
    /**
     * All numbers are given as differences from Date.now(). An offset of null stands for a clock that has had no update
     * yet
     */
    function testRange(
      offset: number | null,
      from: number,
      to: number,
      expected: number,
    ) {
      const clockDateReal = new ClockDateReal({ clockTime: clockTimeMock })
      if (offset != null) {
        clockDateReal.updateOffset(offset, null)
      }
      clockDateReal.updateDate([dateDevice + from, dateDevice + to])
      test(clockDateReal, dateDevice + expected, expected, dateDevice + from)
    }

    testRange(2000, 1000, 5000, 2000)
    // Both ends belong to the range
    testRange(1000, 1000, 5000, 1000)
    testRange(5000, 1000, 5000, 5000)
    testRange(1000, 1000, 1000, 1000)
    testRange(999, 1000, 5000, 3000)
    testRange(5001, 1000, 5000, 3000)
    testRange(null, -1000, 5000, 0)
    testRange(null, 1000, 5000, 3000)
  })

  it('value() follows Date.now() only when it jumps ahead by more than DATE_JUMP_MINIMUM', () => {
    const clockDateReal = new ClockDateReal({ clockTime: clockTimeMock })
    // At the update, clockTimeMock shows 10,000 and not 0
    wait(10_000)
    clockDateReal.updateOffset(0, dateDevice)
    const date = dateDevice
    // A jump of DATE_JUMP_MINIMUM does not change value() yet
    dateDevice += DATE_JUMP_MINIMUM
    test(clockDateReal, date, date - dateDevice, date)
    // A larger jump, such as after a sleep, moves value() by the whole jump
    dateDevice += DATE_JUMP_MINIMUM + 1
    test(
      clockDateReal,
      date + DATE_JUMP_MINIMUM + 1,
      date + DATE_JUMP_MINIMUM + 1 - dateDevice,
      date,
    )
    // Setting the device clock back does not change value()
    dateDevice -= 60 * 60 * 1000
    test(
      clockDateReal,
      date + DATE_JUMP_MINIMUM + 1,
      date + DATE_JUMP_MINIMUM + 1 - dateDevice,
      date,
    )
    // A jump right after an update, before any call of value(), counts too
    clockDateReal.updateOffset(0, null)
    dateDevice += DATE_JUMP_MINIMUM + 1
    test(clockDateReal, dateDevice, 0, null)
  })

  it('value() and dateMinimum are rounded down to whole milliseconds', () => {
    const clockDateReal = new ClockDateReal({ clockTime: clockTimeMock })
    clockDateReal.updateOffset(0, dateDevice)
    const date = dateDevice
    clockTimeMock.addValue(1.75)
    dateDevice += 1
    test(clockDateReal, date + 1, 0, date + 1)
    // The middle of the range lies between two milliseconds
    clockDateReal.updateDate([dateDevice + 5000, dateDevice + 5001])
    test(clockDateReal, dateDevice + 5000, 5000, dateDevice + 5000)
  })

  it('valueUnique grows with every call, and restarts after an update more than 10 minutes back', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const clockDateReal = new ClockDateReal({ clockTime: clockTimeMock })
    expect(clockDateReal.valueUnique()).toBe(dateDevice + 1)
    expect(clockDateReal.valueUnique()).toBe(dateDevice + 2)
    // The calls of valueUnique() do not change value()
    expect(clockDateReal.value()).toBe(dateDevice)

    // This update puts value() 5 minutes below the last result of valueUnique()
    clockDateReal.updateOffset(2 - 5 * 60 * 1000, null)
    expect(clockDateReal.valueUnique()).toBe(dateDevice + 3)
    // This one puts it exactly 10 minutes below
    const offset = 3 - 10 * 60 * 1000
    clockDateReal.updateOffset(offset, null)
    expect(clockDateReal.valueUnique()).toBe(dateDevice + 4)
    expect(warn).not.toHaveBeenCalled()

    // The last result has grown by 1 ms, so with the same offset value() is 10 minutes and 1 ms below it
    clockDateReal.updateOffset(offset, null)
    expect(clockDateReal.valueUnique()).toBe(dateDevice + offset + 1)
    expect(warn.mock.calls).toEqual([
      [
        '[ClockDateReal][setValue] value() moved back below the last valueUnique() by 600001 ms',
      ],
    ])
  })

  it('errors', () => {
    const clockDateReal = new ClockDateReal({ clockTime: clockTimeMock })

    function testError(update: () => void, message: string) {
      expect(update).toThrow(new Error(`[ClockDateReal]${message}`))
    }

    for (const value of [NaN, Infinity, -Infinity]) {
      testError(() => {
        clockDateReal.updateOffset(value, null)
      }, `[updateOffset] offset (${value}) should be a finite number`)
      testError(() => {
        clockDateReal.updateOffset(0, value)
      }, `[updateOffset] dateMinimum (${value}) should be a finite number or null`)
    }
    for (const [from, to] of [
      [NaN, 0],
      [0, NaN],
      [-Infinity, 0],
      [0, Infinity],
      [2, 1],
    ]) {
      testError(() => {
        clockDateReal.updateDate([from, to])
      }, `[updateDate] range ([${from}, ${to}]) should hold two finite numbers with from <= to`)
    }
    test(clockDateReal, dateDevice, null, null)
  })
})
