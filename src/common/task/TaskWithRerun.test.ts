import { describe, it, expect } from 'vitest'
import { LogLevel } from 'src/common/debug'
import { createTaskRerun, TaskWithRerun } from './TaskWithRerun'
import { checkRunAtEveryMoment } from './-test/checkRunAtEveryMoment'
import { checkSkipDelayInner } from './-test/checkSkipDelayInner'
import { checkAbortDuringRun } from './-test/checkAbortDuringRun'

describe('TaskWithRerun', () => {
  it('a run() at any moment of a run gets an execution that starts after it', async () => {
    await checkRunAtEveryMoment(
      execute => createTaskRerun(execute, null).rerun,
      true,
    )
  })

  it('a run() during an execution that another caller started gets an execution after it, also when that execution fails', async () => {
    let executions = 0
    const { base, rerun } = createTaskRerun(
      () => {
        executions++
        if (executions === 1) {
          throw new Error('the execution that another caller started')
        }
        return executions
      },
      null,
      { logLevel: LogLevel.none },
    )
    void base.run()
    expect(await rerun.run()).toBe(2)
  })

  it('skipRerun() cancels the execution that a run() during a run waits for', async () => {
    let executions = 0
    const { rerun } = createTaskRerun(() => {
      executions++
    }, null)
    const run = rerun.run()
    void rerun.run()
    rerun.skipRerun()
    await run
    expect(executions).toBe(1)
  })

  it('skipDelay() and a run() with immediate remove the wait of the task that it wraps, during that wait and during the execution before it', async () => {
    await checkSkipDelayInner(
      (repeated, clock) => new TaskWithRerun(repeated, { clock }),
    )
  })

  it('abort() cancels the execution that a run() before it waits for, and a run() after it gets an execution', async () => {
    await checkAbortDuringRun(
      func => createTaskRerun(func, null, { logLevel: LogLevel.none }).rerun,
    )
  })
})
