import { describe, it, expect, vi, afterEach } from 'vitest'
import { LogLevel } from 'src/common/debug'
import { delay } from 'src/common/async/wait/delay'
import { waitClockTimeMock } from 'src/common/async/wait/waitClockTimeMock'
import { waitMicrotasks } from 'src/common/async/wait/waitMicrotasks'
import { ClockMock } from 'src/common/time/clock'
import {
  createTaskThrottled,
  type ITaskThrottled,
  TaskThrottled,
  type ThrottleOptions,
} from './TaskThrottled'
import { checkRunAtEveryMoment } from './-test/checkRunAtEveryMoment'
import { checkSkipDelayInner } from './-test/checkSkipDelayInner'
import { checkAbortDuringRun } from './-test/checkAbortDuringRun'

describe('TaskThrottled', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  /**
   * Makes calls on a task throttled by a second whose execution takes 100 ms,
   * and checks when its executions start, counted on a mock clock from the start of the test
   */
  async function testStarts(
    options: null | ThrottleOptions,
    callRun: (throttled: ITaskThrottled<null>) => Promise<void>,
    expected: number[],
  ): Promise<void> {
    const clock = new ClockMock()
    const timeStart = clock.time.value()
    const starts: number[] = []
    const { throttled } = createTaskThrottled(
      async (args, { abortSignal }) => {
        starts.push(clock.time.value() - timeStart)
        await delay(100, abortSignal, clock)
      },
      null,
      { throttleTime: 1000, ...options, clock },
    )
    await waitClockTimeMock(clock.time, callRun(throttled))
    expect(starts).toEqual(expected)
  }

  it('skipDelay() ends the wait for the throttle time, also when a run() comes right before or after it', async () => {
    await testStarts(
      null,
      async throttled => {
        await throttled.run()
        const run = throttled.run()
        // This call shortens the wait in progress
        void throttled.run({ throttleTime: 500 })
        throttled.skipDelay()
        await run
      },
      [0, 100],
    )
    await testStarts(
      null,
      async throttled => {
        await throttled.run()
        void throttled.run()
        throttled.skipDelay()
        await throttled.run()
      },
      [0, 100],
    )
  })

  it('skipDelay() during an execution removes the wait of the next one that a run() has planned', async () => {
    await testStarts(
      null,
      async throttled => {
        const run = throttled.run()
        void throttled.run()
        throttled.skipDelay()
        await run
      },
      [0, 100],
    )
  })

  it('skipDelay() with no execution planned starts none, and a later run() still waits', async () => {
    await testStarts(
      null,
      async throttled => {
        const run = throttled.run()
        // The first execution is in progress, and no other one is planned
        throttled.skipDelay()
        void throttled.run()
        await run
      },
      [0, 1000],
    )
    await testStarts(
      null,
      async throttled => {
        await throttled.run()
        // The task is idle
        throttled.skipDelay()
        await throttled.run()
      },
      [0, 1000],
    )
  })

  it('throttleFromEnd of a run() counts its throttle time from the end or the start of the last execution, and a run() without it goes by the options of the task', async () => {
    await testStarts(
      null,
      async throttled => {
        await throttled.run()
        await throttled.run({ throttleFromEnd: true })
        await throttled.run()
      },
      [0, 1100, 2100],
    )
    await testStarts(
      { throttleFromEnd: true },
      async throttled => {
        const run = throttled.run()
        // This call comes during the first execution
        void throttled.run({ throttleFromEnd: false })
        await run
        await throttled.run()
      },
      [0, 1000, 2100],
    )
  })

  it('a run() at any moment of a run gets an execution that starts after it', async () => {
    await checkRunAtEveryMoment(
      execute => createTaskThrottled(execute, null).throttled,
      true,
    )
  })

  it('waitIdle() waits also for the execution that waits for its throttle time', async () => {
    const clock = new ClockMock()
    let executions = 0
    const { throttled } = createTaskThrottled(
      () => {
        executions++
      },
      null,
      { throttleTime: 1000, clock },
    )
    await throttled.run()
    void throttled.run()
    await waitClockTimeMock(clock.time, throttled.waitIdle())
    expect(executions).toBe(2)
  })

  it('skipRerun() cancels the execution that a run() during an execution plans', async () => {
    let executions = 0
    const { throttled } = createTaskThrottled(() => {
      executions++
    }, null)
    const run = throttled.run()
    void throttled.run()
    throttled.skipRerun()
    await run
    expect(executions).toBe(1)
  })

  it('skipRerun() keeps the first execution of a run that waits for its throttle time', async () => {
    const clock = new ClockMock()
    let executions = 0
    const { throttled } = createTaskThrottled(
      () => {
        executions++
      },
      null,
      { throttleTime: 1000, clock },
    )
    await throttled.run()
    const run = throttled.run()
    throttled.skipRerun()
    await waitClockTimeMock(clock.time, run)
    expect(executions).toBe(2)
  })

  it('skipRerun() after a failed execution rejects the run with the error of that execution', async () => {
    const error = new Error('the failure')
    const { throttled } = createTaskThrottled(
      () => {
        throw error
      },
      null,
      { throttleTime: 60 * 1000, logLevel: LogLevel.none },
    )
    const run = throttled.run()
    void throttled.run()
    // The first execution fails, and the run waits a minute for the second one
    await waitMicrotasks()
    throttled.skipRerun()
    await expect(run).rejects.toBe(error)
  })

  it('skipRerun() ends the run with the outcome of its own last execution, never with one that another caller started', async () => {
    let executions = 0
    const { rerun, throttled } = createTaskThrottled(
      () => {
        executions++
        if (executions === 2) {
          throw new Error('the failure for the other caller')
        }
        return executions
      },
      null,
      { throttleTime: 60 * 1000, logLevel: LogLevel.none },
    )
    const run = throttled.run()
    void throttled.run()
    // The first execution succeeds, and the run waits a minute for the next one
    await waitMicrotasks()
    await expect(rerun.run()).rejects.toThrow(
      'the failure for the other caller',
    )
    throttled.skipRerun()
    expect(await run).toBe(1)
  })

  it('a throttle time that no timer can wait rejects its run with the error of the timer, and a later run() executes', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const clock = new ClockMock()
    let executions = 0
    const { throttled } = createTaskThrottled(
      () => {
        executions++
      },
      null,
      { clock },
    )
    await throttled.run()

    const time = clock.time.value()
    let timeReads = 0
    vi.spyOn(clock.time, 'value').mockImplementation(() => {
      timeReads++
      if (timeReads > 100) {
        // Ends a run that starts the failed wait again and again, which would never let this test go on
        throttled.abort()
      }
      return time
    })
    await expect(throttled.run({ throttleTime: NaN })).rejects.toThrow(
      '[delay] milliseconds (NaN) should be a finite number',
    )
    await throttled.run()
    expect(executions).toBe(2)
    expect(consoleError.mock.calls.map(o => o[0])).toEqual([
      '[TaskThrottled] the wait for the throttle time failed',
    ])
  })

  it('skipDelay() and a run() with immediate remove the wait of the task that it wraps, during that wait and during the execution before it', async () => {
    await checkSkipDelayInner(
      (repeated, clock) => new TaskThrottled(repeated, { clock }),
    )
  })

  it('abort() during the wait for the throttle time rejects the run with the abort reason', async () => {
    let executions = 0
    const { throttled } = createTaskThrottled(
      () => {
        executions++
      },
      null,
      { throttleTime: 60 * 1000 },
    )
    await throttled.run()
    const run = throttled.run()
    const reason = new Error('the abort reason')
    throttled.abort(reason)
    await expect(run).rejects.toBe(reason)
    expect(executions).toBe(1)
  })

  it('abort() during an execution whose function ignores it rejects the run with the abort reason', async () => {
    const { throttled } = createTaskThrottled(async () => {
      // Ends after the abort, without an error
      await Promise.resolve()
    }, null)
    const run = throttled.run()
    const reason = new Error('the abort reason')
    throttled.abort(reason)
    await expect(run).rejects.toBe(reason)
  })

  it('abort() cancels the execution that a run() before it waits for, and a run() after it gets an execution', async () => {
    await checkAbortDuringRun(
      func =>
        createTaskThrottled(func, null, { logLevel: LogLevel.none }).throttled,
    )
  })
})
