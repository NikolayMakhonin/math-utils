import { describe, expect, it } from 'vitest'
import { ClockMock } from './ClockMock'

describe('ClockMock', () => {
  it('base', () => {
    const clock = new ClockMock()
    expect(clock.time.value()).toBe(1)
    expect(clock.date.value()).toBe(0)
    // The date advances with the time
    clock.time.addValue(100)
    expect(clock.time.value()).toBe(101)
    expect(clock.date.value()).toBe(100)
    // After a change of the date alone, the time is the same, and the date goes on from its new value
    clock.date.setValue(1000)
    expect(clock.time.value()).toBe(101)
    clock.time.addValue(50)
    expect(clock.date.value()).toBe(1050)
  })

  it('a timer runs at the date at which it is due', () => {
    const clock = new ClockMock()
    const dates: number[] = []
    clock.time.setTimeout(() => {
      dates.push(clock.date.value())
    }, 5)
    clock.time.addValue(20)
    expect(dates).toEqual([5])
    expect(clock.date.value()).toBe(20)
  })
})
