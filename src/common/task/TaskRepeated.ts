import {
  AbortControllerFast,
  AbortError,
  type IAbortControllerFast,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'
import { combineAbortSignals } from 'src/common/async/abort/combineAbortSignals'
import { delay } from 'src/common/async/wait/delay'
import { EMPTY_FUNC } from 'src/common/constants'
import {
  type ArgsDefault,
  type ITaskBaseWithArgs,
  type ITaskDelay,
  type ITaskRepeat,
  type ITaskRerun,
  type TaskRepeatStrategyBefore,
  type TaskRepeatStrategy,
  type TaskFunc,
  type TaskRunOptionsBase,
  type TaskStatusBase,
} from './types'
import { isPromiseLike } from 'src/common/async/promise/isPromiseLike'
import { callRepeatStrategyDelay } from './callRepeatStrategyDelay'
import { logTaskError } from './logTaskError'
import { createTaskRerun, type CreateTaskRerunResult } from './TaskWithRerun'
import type { TaskOptionsBase } from './TaskBase'
import { type ITaskWrapperSource, TaskWrapper } from './TaskWrapper'
import { TaskStatusControllerBase } from './TaskStatusControllerBase'
import {
  type ITaskThrottled,
  type TaskOptionsThrottled,
  TaskThrottled,
} from './TaskThrottled'

export type TaskRunOptionsRepeated = TaskRunOptionsBase & {}

export interface ITaskRepeated<
  Args = ArgsDefault,
  Result = void,
  RunOptions extends TaskRunOptionsRepeated = TaskRunOptionsRepeated,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
>
  extends
    ITaskBaseWithArgs<Args, Result, RunOptions, Status>,
    ITaskDelay,
    ITaskRepeat,
    ITaskRerun {}

export type TaskOptionsRepeated<
  Result = void,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
> = TaskOptionsBase<Result> & {
  readonly repeatStrategy: TaskRepeatStrategy<Result, Status>
}

export class TaskRepeated<
  Args = ArgsDefault,
  Result = void,
  RunOptions extends TaskRunOptionsRepeated = TaskRunOptionsRepeated,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
>
  extends TaskWrapper<Args, Result, RunOptions>
  implements ITaskRepeated<Args, Result, RunOptions>
{
  readonly #options: TaskOptionsRepeated<Result>
  #delayAbortController: IAbortControllerFast | null = null
  #skipRepeat: boolean = false
  /** Whether a call of run() during the run waits for an execution that starts after it */
  #isRunRequested: boolean = false
  /**
   * How many starts the wrapped task had at a call of skipDelay() that came before the next wait of the loop began.
   * That wait ends at once when no execution has started since the call.
   * An execution that has started since the call serves it, so the wait after that execution stays whole.
   * null - there is no such call, or it has removed its wait already
   */
  #totalStartsDelaySkipped: number | null = null
  /**
   * Records the executions of the run in progress, those of its new loops for the calls of run() during it included,
   * so that the strategy decides by the executions of this run alone,
   * while the status of the wrapped task counts the executions of its whole life
   */
  #statusRun: TaskStatusControllerBase<Result> = null!
  /**
   * How many starts of the wrapped task the loop has counted.
   * It counts its own execution at the start, and an execution of another caller at the end
   */
  #totalStartsCounted: number = 0

  constructor(
    task: ITaskWrapperSource<Args, Result, RunOptions, Status>,
    options: TaskOptionsRepeated<Result>,
  ) {
    super(task, {
      statusController: new TaskStatusControllerBase({}, options),
    })
    this.#options = options
  }

  /**
   * Whether another caller started an execution of the wrapped task that the loop has not counted yet.
   * The loop waits for its end and counts it, and only then begins the wait before the next execution
   */
  private get hasExecutionUncounted(): boolean {
    return this.#totalStartsCounted !== this.statusInner.totalStarts
  }

  /** Counts the executions of the wrapped task that have ended, never the one in progress */
  private countExecutionsEnded(): void {
    const { isRunning, totalStarts } = this.statusInner
    this.#totalStartsCounted = isRunning ? totalStarts - 1 : totalStarts
  }

  private abortDelay(): void {
    if (this.#delayAbortController) {
      this.#delayAbortController.abort()
      this.#delayAbortController = null
    }
  }

  private createDelayAbortSignal(
    abortSignal: IAbortSignalFast,
  ): IAbortSignalFast {
    const delayAbortController = new AbortControllerFast()
    this.#delayAbortController = delayAbortController
    if (this.hasExecutionUncounted) {
      // Another caller started an execution before this wait began, so the wait ends at once,
      // while a delay function still decides whether the loop stops.
      // A call of skipDelay() during that execution stays stored for the wait after that execution
      delayAbortController.abort()
    } else if (this.#totalStartsDelaySkipped === this.statusInner.totalStarts) {
      // A call of skipDelay() came before this wait began, and no execution has started since that call.
      // The call removes this wait alone
      this.#totalStartsDelaySkipped = null
      delayAbortController.abort()
    }
    // The wait ends when another caller starts an execution of the wrapped task,
    // because the loop begins it anew after that execution
    const unsubscribe = this._task.subscribe(() => {
      if (this.hasExecutionUncounted) {
        this.abortDelay()
      }
    })
    // Every wait ends with a call of abortDelay(), which ends this subscription too
    delayAbortController.signal.subscribe(unsubscribe)
    return combineAbortSignals(delayAbortController.signal, abortSignal)
  }

  /**
   * Waits a delay that the strategy gave.
   * A delay of 0 waits a timer of 0 ms, as setTimeout(func, 0) does, while delay() resolves at once for it,
   * so that a loop of executions that end in microtasks gives other tasks a turn.
   * A wait whose signal is aborted already waits no timer
   */
  private waitDelay(
    milliseconds: number,
    abortSignal: IAbortSignalFast,
  ): Promise<void> {
    if (milliseconds === 0 && !abortSignal.aborted) {
      return new Promise<void>(resolve => {
        this.clock.time.setTimeout(resolve, 0)
      })
    }
    return delay(milliseconds, abortSignal, this.clock)
  }

  skipDelay(): void {
    if (this.#delayAbortController == null || this.hasExecutionUncounted) {
      // The loop has yet to begin the wait before its next execution.
      // After an execution that another caller started during a wait, the loop begins that wait anew
      this.#totalStartsDelaySkipped = this.statusInner.totalStarts
    }
    this.abortDelay()
    super.skipDelay()
  }

  skipRepeat(): void {
    this.#skipRepeat = true
    this.abortDelay()
    super.skipRepeat()
  }

  skipRerun(): void {
    // The run no longer owes an execution to the calls of run() before this one
    this.#isRunRequested = false
    super.skipRerun()
  }

  abort(reason?: any): void {
    // The abort cancels the execution that the calls of run() before it wait for,
    // and a skipDelay() before it must not shorten a wait of a run() after it
    this.#isRunRequested = false
    this.#totalStartsDelaySkipped = null
    super.abort(reason)
  }

  protected async runInternal(): Promise<Result> {
    // A new loop answers every call of run() before it, because the strategy decides whether it executes
    this.#isRunRequested = false
    // The signal of this loop, which stays aborted after an abort(),
    // while abort() gives the task a fresh signal for the loops after it
    const abortSignal = this.status.abortSignal
    // The reason of a stop of the strategy, with which a run that executed nothing rejects
    let stopReason: unknown
    const statusRun = this.#statusRun
    try {
      this.countExecutionsEnded()
      // The decision for an execution that another caller started before this loop.
      // The first iteration waits for such an execution without asking the strategy.
      // The next iteration then follows at once and asks the strategy,
      // so that the calls of run() get an execution that starts after them
      let strategyResult:
        void | undefined | null | TaskRepeatStrategyBefore<Result> = {
        delay: -1,
      }
      while (!abortSignal.aborted && !this.#skipRepeat) {
        // If task was started during delay stage, then we should wait idle and run delay with previous strategyResult
        if (!this.hasExecutionUncounted) {
          strategyResult = this.#options.repeatStrategy(statusRun.status)

          if (strategyResult?.stop) {
            // The stop ends the loop without an abort,
            // which would also cancel the new loop that a call of run() during this one waits for
            stopReason = strategyResult.stopReason
            break
          }
        }

        if (this.hasExecutionUncounted || !strategyResult?.skipRun) {
          // The controller statusRun counts the execution of this iteration,
          // whether this loop starts it or another caller started it.
          // The loop waits for its end whatever its result,
          // because statusRun keeps the result or the error in its status,
          // by which the strategy decides whether to repeat, and by which the run settles at its end
          void statusRun.run(async () => {
            if (!this.hasExecutionUncounted) {
              // This execution starts after every call of run() before it, so it serves them
              this.#isRunRequested = false
              const run = super.runInternal()
              // This execution is counted at its start.
              // A listener of the status can start another one right at its end, and a later count would include it
              this.#totalStartsCounted = this.statusInner.totalStarts
              return run
            }
            // Waits for the wrapped task alone, because this.waitIdle() also waits for the end of this run,
            // which would never come while this line waits
            await this._task.waitIdle()
            this.countExecutionsEnded()
            if (this.statusInner.lastHasError) {
              throw this.statusInner.lastError
            }
            return this.statusInner.lastResult!
          })
          await statusRun.wait()
        }

        if (this.#skipRepeat || abortSignal.aborted) {
          break
        }

        const _delay = strategyResult?.delay
        if (_delay == null) {
          // The strategy prescribes no next execution
          break
        }

        if (typeof _delay === 'number') {
          // A negative delay means no delay.
          // A NaN delay goes on to delay(), which throws for it
          if (_delay >= 0 || Number.isNaN(_delay)) {
            const delayAbortSignal = this.createDelayAbortSignal(abortSignal)
            await this.waitDelay(_delay, delayAbortSignal).catch(EMPTY_FUNC)
            this.abortDelay()
          }
        } else {
          const delayAbortSignal = this.createDelayAbortSignal(abortSignal)
          const delayResultOrPromise = callRepeatStrategyDelay(
            _delay,
            statusRun.status,
            delayAbortSignal,
          )
          const delayFuncResult = isPromiseLike(delayResultOrPromise)
            ? await delayResultOrPromise
            : delayResultOrPromise

          if (this.#skipRepeat || abortSignal.aborted) {
            break
          }

          let afterDelay: number | null | undefined

          if (typeof delayFuncResult === 'number') {
            afterDelay = delayFuncResult
          } else if (delayFuncResult != null) {
            if (delayFuncResult.stop) {
              stopReason = delayFuncResult.stopReason
              break
            }
            afterDelay = delayFuncResult.delay
          }

          if (afterDelay == null) {
            // The delay function prescribes no next execution
            break
          }

          // A negative delay means no delay.
          // A NaN delay goes on to delay(), which throws for it
          if (afterDelay >= 0 || Number.isNaN(afterDelay)) {
            await this.waitDelay(afterDelay, delayAbortSignal).catch(EMPTY_FUNC)
          }

          this.abortDelay()
        }
      }
    } catch (error) {
      // An error of the strategy, of its delay function, or of a delay that it gave.
      // An error of an execution never comes here, and TaskBase logs it
      logTaskError(
        '[TaskRepeated] the repeat strategy failed',
        error,
        this.#options,
      )
      throw error
    } finally {
      this.abortDelay()
      this.#skipRepeat = false
    }

    // The run settles with the outcome of its own executions
    abortSignal.throwIfAborted()
    const status = statusRun.status
    if (status.timeLastEnd == null) {
      if (stopReason != null) {
        throw stopReason
      }
      throw new AbortError('[TaskRepeated] stopped before the first execution')
    }
    if (status.lastHasError) {
      throw status.lastError
    }
    return status.lastResult!
  }

  run(options?: null | RunOptions): Promise<Result> {
    if (this.status.isRunning) {
      // The run owes this call an execution that starts after it.
      // It is the next execution of the loop, or, when the loop ends before one,
      // the execution of a new loop of this run, which asks the strategy again with the status of this run
      this.#isRunRequested = true
    } else {
      // This call starts a new run, and a skipDelay() before it must not shorten a wait of this run
      this.#totalStartsDelaySkipped = null
      // Without the signal of the options, which would keep the status of every ended run
      this.#statusRun = new TaskStatusControllerBase<Result>(
        {},
        {
          clock: this.clock,
          successPredicate: this.#options.successPredicate,
        },
      )
    }
    // Calling run() cancels any pending skipRepeat
    this.#skipRepeat = false
    return super.run(options)
  }

  protected hasPendingRun(): boolean {
    return this.#isRunRequested
  }
}

export type CreateTaskRepeatedResult<
  Args = ArgsDefault,
  Result = void,
> = CreateTaskRerunResult<Args, Result> & {
  repeated: ITaskRepeated<Args, Result>
}

export function createTaskRepeated<Args = ArgsDefault, Result = void>(
  func: TaskFunc<Args, Result>,
  args: Args,
  options: TaskOptionsRepeated<Result>,
): CreateTaskRepeatedResult<Args, Result> {
  const base = createTaskRerun(func, args, options)
  const repeated = new TaskRepeated(base.rerun, options)
  return {
    ...base,
    repeated,
  }
}

export type CreateTaskRepeatedThrottledResult<
  Args = ArgsDefault,
  Result = void,
> = CreateTaskRepeatedResult<Args, Result> & {
  throttled: ITaskThrottled<Args, Result>
}

export function createTaskRepeatedThrottled<Args = ArgsDefault, Result = void>(
  func: TaskFunc<Args, Result>,
  args: Args,
  options: TaskOptionsRepeated<Result> & TaskOptionsThrottled<Result>,
): CreateTaskRepeatedThrottledResult<Args, Result> {
  const base = createTaskRepeated(func, args, options)
  const throttled = new TaskThrottled(base.repeated, options)
  return {
    ...base,
    throttled,
  }
}
