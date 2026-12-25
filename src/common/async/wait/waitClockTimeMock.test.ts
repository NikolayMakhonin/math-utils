import { describe, expect, it } from 'vitest'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { EMPTY_FUNC } from 'src/common/constants'
import { ManualPromise } from 'src/common/async/promise/ManualPromise'
import { ClockTimeMock } from 'src/common/time/clock-time'
import { waitClockTimeMock } from './waitClockTimeMock'
import { waitMicrotasks } from './waitMicrotasks'

describe('waitClockTimeMock', () => {
  it('base', async () => {
    const clockTimeMock = new ClockTimeMock()
    expect(clockTimeMock.value()).toBe(1)
    await waitClockTimeMock(clockTimeMock)
    expect(clockTimeMock.value()).toBe(1)

    clockTimeMock.setTimeout(EMPTY_FUNC, 123)
    await waitClockTimeMock(clockTimeMock)
    expect(clockTimeMock.value()).toBe(124)

    clockTimeMock.setValue(1000)
    clockTimeMock.setTimeout(EMPTY_FUNC, 5)
    clockTimeMock.setTimeout(EMPTY_FUNC, 17)
    clockTimeMock.setTimeout(EMPTY_FUNC, 11)
    clockTimeMock.setTimeout(EMPTY_FUNC, 16)
    await waitClockTimeMock(clockTimeMock)
    expect(clockTimeMock.value()).toBe(1017)

    clockTimeMock.setValue(2000)
    clockTimeMock.setTimeout(EMPTY_FUNC, 5)
    clockTimeMock.setTimeout(EMPTY_FUNC, 17)
    clockTimeMock.setTimeout(EMPTY_FUNC, 11)
    clockTimeMock.setTimeout(EMPTY_FUNC, 16)
    await Promise.all(
      Array.from({ length: 10 }, () => waitClockTimeMock(clockTimeMock)),
    )
    expect(clockTimeMock.value()).toBe(2017)

    clockTimeMock.setTimeout(EMPTY_FUNC, 5)
    await waitClockTimeMock(clockTimeMock, null, {
      timeout: 0,
      awaitsPerIteration: 1,
    })
    expect(clockTimeMock.value()).toBe(2017)
    await waitClockTimeMock(clockTimeMock, null, { timeout: -1 })
    expect(clockTimeMock.value()).toBe(2017)
    await waitClockTimeMock(clockTimeMock, null, { awaitsPerIteration: 1 })
    expect(clockTimeMock.value()).toBe(2022)
  })

  it('with a promise, settles as the promise does, and leaves the later timers', async () => {
    const error = new Error('the failure')
    for (const awaitsPerIteration of [null, 1]) {
      const clockTimeMock = new ClockTimeMock()
      const resolved = new Promise<string>(resolve => {
        clockTimeMock.setTimeout(() => {
          resolve('value')
        }, 5)
      })
      const rejected = new Promise<string>((_, reject) => {
        clockTimeMock.setTimeout(() => {
          reject(error)
        }, 10)
      })
      clockTimeMock.setTimeout(EMPTY_FUNC, 15)

      expect(
        await waitClockTimeMock(clockTimeMock, resolved, {
          awaitsPerIteration,
        }),
      ).toBe('value')
      expect(clockTimeMock.value()).toBe(6)
      await expect(
        waitClockTimeMock(clockTimeMock, rejected, { awaitsPerIteration }),
      ).rejects.toBe(error)
      expect(clockTimeMock.value()).toBe(11)
      expect(clockTimeMock.queueSize).toBe(1)
    }
  })

  it('with an abort signal, resolves when the signal aborts, and leaves the later timers', async () => {
    for (const awaitsPerIteration of [null, 1]) {
      const clockTimeMock = new ClockTimeMock()
      const abortController = new AbortControllerFast()
      clockTimeMock.setTimeout(() => {
        abortController.abort()
      }, 5)
      clockTimeMock.setTimeout(EMPTY_FUNC, 10)
      // The second call gets a signal that has aborted already
      for (let i = 0; i < 2; i++) {
        await waitClockTimeMock(clockTimeMock, abortController.signal, {
          awaitsPerIteration,
        })
        expect(clockTimeMock.value()).toBe(6)
        expect(clockTimeMock.queueSize).toBe(1)
      }
    }
  })

  it('ends at the abort, without the rest of the awaits before a step', async () => {
    const abortController = new AbortControllerFast()
    let hasEnded = false
    void waitClockTimeMock(new ClockTimeMock(), abortController.signal, {
      awaitsPerIteration: 100,
    }).then(() => {
      hasEnded = true
    })
    abortController.abort()
    for (let i = 0; i < 10; i++) {
      await Promise.resolve()
    }
    expect(hasEnded).toBe(true)
  })

  it('timeout stops the clock, and ends the wait unless a promise is still pending', async () => {
    for (const awaitsPerIteration of [null, 1]) {
      const clockTimeMock = new ClockTimeMock()
      const times: number[] = []
      for (const timeout of [5, 10, 15]) {
        clockTimeMock.setTimeout(() => {
          times.push(clockTimeMock.value())
        }, timeout)
      }
      await waitClockTimeMock(clockTimeMock, null, {
        timeout: 12,
        awaitsPerIteration,
      })
      expect(times).toEqual([6, 11])
      expect(clockTimeMock.value()).toBe(13)
      await waitClockTimeMock(clockTimeMock, null, {
        timeout: 12,
        awaitsPerIteration,
      })
      expect(times).toEqual([6, 11, 16])
      expect(clockTimeMock.value()).toBe(16)

      // No timer resolves this promise. So the clock moves to the end of the timeout and stops there, while the wait
      // goes on
      const { promise, resolve } = new ManualPromise<string>()
      const result = waitClockTimeMock(clockTimeMock, promise, {
        timeout: 12,
        awaitsPerIteration,
      })
      while (clockTimeMock.value() < 28) {
        await waitMicrotasks()
      }
      resolve('value')
      expect(await result).toBe('value')
      expect(clockTimeMock.value()).toBe(28)
    }
  })

  it('awaitsPerIteration is the count of awaits before each step', async () => {
    async function setTimerAfterAwaits(
      clockTimeMock: ClockTimeMock,
      awaitsCount: number,
    ) {
      for (let i = 0; i < awaitsCount; i++) {
        await Promise.resolve().then(EMPTY_FUNC)
      }
      clockTimeMock.setTimeout(EMPTY_FUNC, 5)
    }

    for (const awaitsPerIteration of [1, 2, 3]) {
      for (const awaitsLateCount of [0, 1]) {
        const awaitsCount = awaitsPerIteration + awaitsLateCount
        // A timer that the code creates before the wait ends moves the clock by 5. A timer that it creates later does
        // not move the clock
        const duration = awaitsLateCount === 0 ? 5 : 0

        const clockFirstStep = new ClockTimeMock()
        void setTimerAfterAwaits(clockFirstStep, awaitsCount)
        await waitClockTimeMock(clockFirstStep, null, { awaitsPerIteration })
        expect(clockFirstStep.value()).toBe(1 + duration)

        const clockLaterStep = new ClockTimeMock()
        clockLaterStep.setTimeout(() => {
          void setTimerAfterAwaits(clockLaterStep, awaitsCount)
        }, 5)
        await waitClockTimeMock(clockLaterStep, null, { awaitsPerIteration })
        expect(clockLaterStep.value()).toBe(6 + duration)
      }
    }
  })

  it('with awaitsPerIteration, a promise that settles through a macrotask ends the wait', async () => {
    const clockTimeMock = new ClockTimeMock()
    // A timer of the platform resolves the promise in a macrotask, while the clock has no timer
    const promise = new Promise<number>(resolve => {
      setTimeout(() => resolve(1), 0)
    })
    const result = await waitClockTimeMock(clockTimeMock, promise, {
      awaitsPerIteration: 1,
    })
    expect(result).toBe(1)
  })

  it('runs also the timers that other timers and microtasks create', async () => {
    const clockTimeMock = new ClockTimeMock()
    let timersCount = 0
    let leavesCount = 0
    let timeMax = 1
    // Creates a tree of timers and microtasks. On an odd level, each node is a timer, on an even one a microtask, and
    // each of them creates its child nodes when it runs
    function addNodes(level: number, countPerLevel: number) {
      if (level === 0) {
        leavesCount++
        return
      }
      for (let i = 0; i < countPerLevel; i++) {
        if (level % 2 === 0) {
          void Promise.resolve().then(() => {
            addNodes(level - 1, countPerLevel)
          })
        } else {
          // The timeouts differ, so that the timers do not run in the order in which the test creates them
          timersCount++
          const timeout = (timersCount * 37) % 100
          timeMax = Math.max(timeMax, clockTimeMock.value() + timeout)
          clockTimeMock.setTimeout(() => {
            addNodes(level - 1, countPerLevel)
          }, timeout)
        }
      }
    }

    for (let count = 0; count < 5; count++) {
      leavesCount = 0
      addNodes(count, count)
      await waitClockTimeMock(clockTimeMock)
      expect(leavesCount).toBe(count ** count)
      expect(clockTimeMock.value()).toBe(timeMax)
    }
  })

  it('rejects with the error that a timer throws', async () => {
    const clockTimeMock = new ClockTimeMock()
    const error = new Error('the failure')
    clockTimeMock.setTimeout(() => {
      throw error
    }, 5)
    await expect(waitClockTimeMock(clockTimeMock)).rejects.toBe(error)
  })

  it('errors', async () => {
    for (const awaitsPerIteration of [0, -1, 1.5, NaN, Infinity]) {
      await expect(
        waitClockTimeMock(new ClockTimeMock(), null, { awaitsPerIteration }),
      ).rejects.toThrow(
        new Error(
          `[waitClockTimeMock] awaitsPerIteration (${awaitsPerIteration}) should be an integer >= 1`,
        ),
      )
    }
    for (const timeout of [NaN, Infinity, -Infinity]) {
      await expect(
        waitClockTimeMock(new ClockTimeMock(), null, { timeout }),
      ).rejects.toThrow(
        new Error(
          `[waitClockTimeMock] timeout (${timeout}) should be a finite number`,
        ),
      )
    }
  })
})
