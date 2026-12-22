import {
  AbortControllerFast,
  type IAbortControllerFast,
} from '@flemist/abort-controller-fast'
import { combineAbortSignals } from 'src/common/async/abort/combineAbortSignals'
import { delay } from 'src/common/async/wait/delay'
import { EMPTY_FUNC } from 'src/common/constants'
import {
  type ArgsDefault,
  type ITaskBaseWithArgs,
  type ITaskDelay,
  type ITaskRerun,
  type TaskFunc,
  type TaskRunOptionsBase,
  type TaskStatusBase,
} from './types'
import { logTaskError } from './logTaskError'
import { createTaskRerun, type CreateTaskRerunResult } from './TaskWithRerun'
import type { TaskOptionsBase } from './TaskBase'
import { type ITaskWrapperSource, TaskWrapper } from './TaskWrapper'
import { TaskStatusControllerBase } from './TaskStatusControllerBase'

/** Options of one call of run(). A throttle option that the call leaves out has its value from the options of the task */
export type TaskRunOptionsThrottled = TaskRunOptionsBase & ThrottleOptions

export interface ITaskThrottled<
  Args = ArgsDefault,
  Result = void,
  RunOptions extends TaskRunOptionsThrottled = TaskRunOptionsThrottled,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
>
  extends
    ITaskBaseWithArgs<Args, Result, RunOptions, Status>,
    ITaskDelay,
    ITaskRerun {}

export type ThrottleOptionsTime = {
  readonly throttleTime?: null | number
  readonly throttleTimeMax?: null | number
}

export type ThrottleOptions = ThrottleOptionsTime & {
  /**
   * false/undefined - throttle time counts from the last execution start
   * true - throttle time counts from the last execution end;
   *   executes immediately when never executed or enough time passed
   */
  readonly throttleFromEnd?: null | boolean
}

export type TaskOptionsThrottled<Result = void> = TaskOptionsBase<Result> &
  ThrottleOptions

export class TaskThrottled<
  Args = ArgsDefault,
  Result = void,
  RunOptions extends TaskRunOptionsThrottled = TaskRunOptionsThrottled,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
>
  extends TaskWrapper<Args, Result, RunOptions>
  implements ITaskThrottled<Args, Result, RunOptions>
{
  readonly #options: null | TaskOptionsThrottled<Result>
  #timerAbortController: IAbortControllerFast | null = null
  #timeTimerTarget: number | null = null
  #timeNextCall: number | null = null
  #timeLastStart: number | null = null
  #timeLastEnd: number | null = null
  #throttleTimeCurrent: number | null = null
  #throttleTimeMaxCurrent: number | null = null
  #throttleFromEnd: boolean = false
  /**
   * The last execution of the wrapped task that this task started, with whose outcome its run settles.
   * The status of the wrapped task can hold the outcome of an execution that another caller started
   */
  #executionLast!: Promise<Result>

  constructor(
    task: ITaskWrapperSource<Args, Result, RunOptions, Status>,
    options?: null | TaskOptionsThrottled<Result>,
  ) {
    super(task, {
      statusController: new TaskStatusControllerBase({}, options),
    })
    this.#options = options ?? null
  }

  private updateThrottleTime(
    throttleTime?: null | number,
    throttleTimeMax?: null | number,
  ): void {
    const throttleTimeNew = throttleTime ?? this.#options?.throttleTime ?? 0
    this.#throttleTimeCurrent =
      this.#throttleTimeCurrent == null
        ? throttleTimeNew
        : Math.min(this.#throttleTimeCurrent, throttleTimeNew)
    this.#throttleTimeMaxCurrent =
      throttleTimeMax ?? this.#options?.throttleTimeMax ?? null
  }

  private updateTimeNextCall(): void {
    if (this.#throttleTimeCurrent == null) {
      return
    }
    const time = this.clock.time.value()
    const timeLastCall = this.#throttleFromEnd
      ? this.#timeLastEnd
      : this.#timeLastStart
    let newTimeNextCall =
      timeLastCall == null ? time : timeLastCall + this.#throttleTimeCurrent
    if (this.#throttleTimeMaxCurrent != null) {
      newTimeNextCall = Math.min(
        newTimeNextCall,
        (timeLastCall ?? time) + this.#throttleTimeMaxCurrent,
      )
    }
    this.#timeNextCall = newTimeNextCall
    if (
      this.#timeTimerTarget != null &&
      this.#timeNextCall < this.#timeTimerTarget
    ) {
      // The timer ends too late, so process() goes on now and waits anew by #timeNextCall
      this.abortDelay()
    }
  }

  private update(
    throttleTime?: null | number,
    throttleTimeMax?: null | number,
    throttleFromEnd?: null | boolean,
  ): void {
    this.#throttleFromEnd =
      throttleFromEnd ?? this.#options?.throttleFromEnd ?? false
    this.updateThrottleTime(throttleTime, throttleTimeMax)
    this.updateTimeNextCall()
  }

  private async process(): Promise<void> {
    // The signal of this call of process(), which stays aborted after an abort(),
    // while abort() gives the task a fresh signal for the calls after it
    const abortSignal = this.status.abortSignal
    while (true) {
      while (true) {
        abortSignal.throwIfAborted()

        const time = this.clock.time.value()
        // A null #throttleTimeCurrent means that no execution is pending.
        // The method run() sets it, and abort(), skipRerun(), the start of an execution and a failed wait
        // set it to null
        this.#timeTimerTarget =
          this.#throttleTimeCurrent == null ? null : this.#timeNextCall

        if (this.#timeTimerTarget == null || this.#timeTimerTarget <= time) {
          break
        }

        this.#timerAbortController = new AbortControllerFast()
        const timerAbortSignal = combineAbortSignals(
          this.#timerAbortController.signal,
          abortSignal,
        )
        try {
          await delay(
            this.#timeTimerTarget - time,
            timerAbortSignal,
            this.clock,
          ).catch(EMPTY_FUNC)
        } catch (error) {
          // The function delay() throws for a time that no timer can wait, such as NaN or Infinity.
          // The calls of run() that wait for this execution get the error.
          // With the throttle time still set, hasPendingRun() would stay true, and the run would start this wait again without end
          this.#throttleTimeCurrent = null
          logTaskError(
            '[TaskThrottled] the wait for the throttle time failed',
            error,
            this.#options,
          )
          throw error
        }
        this.abortDelay()
      }

      if (this.#timeTimerTarget == null) {
        break
      }

      this.#timeTimerTarget = null
      this.#throttleTimeCurrent = null

      this.#timeLastStart = this.clock.time.value()
      try {
        this.#executionLast = super.runInternal()
        await this.#executionLast
      } finally {
        this.#timeLastEnd = this.clock.time.value()
        this.updateTimeNextCall()
      }
    }
  }

  private abortDelay(): void {
    if (this.#timerAbortController) {
      this.#timerAbortController.abort()
      this.#timerAbortController = null
    }
  }

  skipDelay(): void {
    if (this.#throttleTimeCurrent != null) {
      // The planned execution gets a throttle time of 0, so it starts at once, or right after the execution in progress.
      // A call of run() right after this one keeps the 0, because it can only make the throttle time smaller
      this.#throttleTimeCurrent = 0
      this.updateTimeNextCall()
    }
    super.skipDelay()
  }

  abort(reason?: any): void {
    // The abort cancels the execution that the calls of run() before it wait for.
    // A wait for the throttle time in progress ends by the abort signal of the run
    this.#throttleTimeCurrent = null
    super.abort(reason)
  }

  skipRerun(): void {
    if (this.hasExecuted) {
      // An execution that the run plans after one of its executions is a rerun,
      // while the first execution of a run that waits for its throttle time is not
      this.#throttleTimeCurrent = null
      this.abortDelay()
    }
    super.skipRerun()
  }

  run(options?: null | RunOptions): Promise<Result> {
    const { throttleTime, throttleTimeMax, throttleFromEnd } = options ?? {}
    this.update(throttleTime, throttleTimeMax, throttleFromEnd)
    return super.run(options)
  }

  protected async runInternal(): Promise<Result> {
    await this.process()
    // The last execution of the run can have failed in an earlier call of process().
    // This call then executed nothing, because skipRerun() cancelled the execution that it waited for,
    // and the run still ends with the error of the failed one
    return this.#executionLast
  }

  protected hasPendingRun(): boolean {
    // The method run() sets the throttle time of its call,
    // and abort(), skipRerun(), the start of an execution and a failed wait clear it
    return this.#throttleTimeCurrent != null
  }
}

export type CreateTaskThrottledResult<
  Args = ArgsDefault,
  Result = void,
> = CreateTaskRerunResult<Args, Result> & {
  throttled: ITaskThrottled<Args, Result>
}

export function createTaskThrottled<Args = ArgsDefault, Result = void>(
  func: TaskFunc<Args, Result>,
  args: Args,
  options?: null | TaskOptionsThrottled<Result>,
): CreateTaskThrottledResult<Args, Result> {
  const base = createTaskRerun(func, args, options)
  const throttled = new TaskThrottled(base.rerun, options)
  return {
    ...base,
    throttled,
  }
}
