import { type IObservable } from 'src/common/rx'
import { type IClock } from 'src/common/time/clock'
import type { PromiseLikeOrValue } from 'src/common/types/common'
import { type IAbortSignalFast } from '@flemist/abort-controller-fast'

export type ArgsDefault = void | undefined | null

export type TaskStatusBase<Result = any> = {
  readonly abortSignal: IAbortSignalFast
  readonly clock: IClock
  /**
   * true - task is currently running
   */
  readonly isRunning: boolean
  /**
   * true - when task aborted during isRunning state
   */
  readonly isAborted: boolean
  /**
   * First start time
   * null - never started
   */
  readonly timeFirstStart: null | number
  /**
   * Start time of the last completed execution
   * null - no execution has completed yet
   */
  readonly timeLastStartCompleted: null | number
  /**
   * Last start time
   * null - never started
   */
  readonly timeLastStart: null | number
  /**
   * Last end time
   * null - never ended
   * if timeLastEnd != null then at least lastResult or lastError is present
   */
  readonly timeLastEnd: null | number
  /**
   * Last success time
   * null - never succeeded
   * Determined by successPredicate, not by whether the execution threw
   * Can be non-null even if lastHasError is true
   */
  readonly timeLastSuccess: null | number
  /**
   * Last failure time
   * null - never failed
   * Determined by successPredicate, not by whether the execution threw
   * Can be non-null even if lastHasError is false
   */
  readonly timeLastFailed: null | number
  /**
   * Reason for last failure from successPredicate
   */
  readonly lastFailedReason: any

  /**
   * When timeLastEnd != null:
   * true - lastError is set and lastResult is undefined
   * false - lastError is undefined and lastResult is set
   * When timeLastEnd == null: always false (initial state, no execution completed)
   */
  readonly lastHasError: boolean
  /**
   * Represents total count of task starts
   * 0 - never started yet
   */
  readonly totalStarts: number

  /**
   * If lastHasError is false then lastError is undefined
   *
   * Note that lastError can be undefined even if lastHasError is true
   * in the `throw undefined` case
   */
  readonly lastError?: any
  /**
   * If lastHasError is true then lastResult is undefined
   */
  readonly lastResult?: Result
  /**
   * Count of consecutive successful runs since the last failure
   * Resets to 0 on failure
   * null - task never ended yet
   */
  readonly lastSuccessRuns?: null | number
  /**
   * Count of consecutive failed runs since the last success
   * Resets to 0 on success
   * null - task never ended yet
   */
  readonly lastFailedRuns?: null | number
  /**
   * Start time of the first of the consecutive failed runs that lastFailedRuns counts
   * null - no run has failed since the last success
   */
  readonly timeLastFailedRunsStart: null | number
}

export interface ITaskStatus<
  Result = any,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
> extends IObservable<Status> {
  /**
   * Status reflects this task's run() as a whole,
   * including all internal stages (delays, retries, iterations, task execution, etc)
   */
  readonly status: Status
}

export type TaskRunOptionsBase = {
  /**
   * true - this run() also removes the wait before the next execution, as skipDelay() does,
   * and never starts an execution out of its turn
   */
  readonly immediate?: null | boolean
}

export interface ITaskRun<
  Result = void,
  RunOptions extends TaskRunOptionsBase = TaskRunOptionsBase,
> {
  run(options?: null | RunOptions): Promise<Result>
  /** Abort current and scheduled executions */
  abort(reason?: any): void
  /** Wait for current execution to complete */
  wait(): Promise<void>
  /** Wait until no execution is running and no rerun is pending */
  waitIdle(): Promise<void>
}

export interface ITaskBase<
  Result = void,
  RunOptions extends TaskRunOptionsBase = TaskRunOptionsBase,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
>
  extends ITaskStatus<Result, Status>, ITaskRun<Result, RunOptions> {}

export interface ITaskArgs<Args = ArgsDefault> {
  /** Function arguments for next execution */
  args: Args
}

export interface ITaskBaseWithArgs<
  Args = ArgsDefault,
  Result = void,
  RunOptions extends TaskRunOptionsBase = TaskRunOptionsBase,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
>
  extends ITaskBase<Result, RunOptions, Status>, ITaskArgs<Args> {}

/** Task that inserts delays between executions */
export interface ITaskDelay {
  /**
   * Removes the wait before the next planned execution.
   * That execution starts at once, or right after the execution in progress.
   * Does nothing when no execution is planned
   */
  skipDelay(): void
}

/**
 * Guarantees that the task will be executed at least once
 * after last call of run() until next call of run() or abort()
 */
export interface ITaskRerun {
  skipRerun(): void
}

export interface ITaskRepeat {
  skipRepeat(): void
}

export type SuccessPredicateResult =
  | { readonly success: true }
  | { readonly success?: null | false; readonly reason: any }

export type TaskSuccessPredicate<
  Result = any,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
> = (status: Status) => true | SuccessPredicateResult

/**
 * Decision of a repeat strategy before an execution of a repeated task: whether the execution comes,
 * and when the task executes again after it
 */
export type TaskRepeatStrategyBefore<
  Result = any,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
> = {
  /** true - ends the repetition before this execution */
  readonly stop?: null | boolean
  readonly stopReason?: any
  /** true - skips this execution and goes to the delay at once */
  readonly skipRun?: null | boolean
  /**
   * When the task executes again after this execution
   *
   * - -1 - at once
   * - 0 - after a timer of 0 ms, like setTimeout(func, 0)
   * - number - after that many ms
   * - function - decides after the execution, and can wait before its decision
   * - null - no decision, after which the repetition ends
   */
  readonly delay?: null | number | TaskRepeatStrategyDelay<Result, Status>
}

/**
 * Decides after an execution of a repeated task when the task executes again, and can wait before its decision
 *
 * @returns when the task executes again after the wait of the function
 * - -1 - at once
 * - 0 - after a timer of 0 ms, like setTimeout(func, 0)
 * - number - after that many ms
 * - TaskRepeatStrategyAfter - a stop or a delay
 * - null - no decision, after which the repetition ends
 *
 * @param status - status of the executions of the current run, as the strategy gets it
 * @param delayAbortSignal - aborts when the wait ends early: by skipDelay(), by run() with immediate, by skipRepeat(), by an abort of the task,
 * or by an execution of the task that another caller starts beside the repetition.
 * The function is called again after such an execution, unless its result has ended the repetition.
 * The signal can be aborted from the start, because skipDelay() or such an execution can come before the wait.
 * A throw or a rejection of the function with the abort reason of this signal is no error, and ends its wait as the early end of a numeric delay does
 */
export type TaskRepeatStrategyDelay<
  Result = any,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
> = (
  status: Status,
  delayAbortSignal: IAbortSignalFast,
) => PromiseLikeOrValue<
  void | undefined | null | number | TaskRepeatStrategyAfter
>

/** Decision of a repeat strategy after an execution of a repeated task */
export type TaskRepeatStrategyAfter = {
  /** true - ends the repetition */
  readonly stop?: null | boolean
  readonly stopReason?: any
  /**
   * When the task executes again
   *
   * - -1 - at once
   * - 0 - after a timer of 0 ms, like setTimeout(func, 0)
   * - number - after that many ms
   * - null - no decision, after which the repetition ends
   */
  readonly delay?: null | number
}

/**
 * Decides before each execution of a repeated task whether it comes, and when the task executes again after it;
 * null - no decision: the execution comes, and the repetition ends after it
 *
 * @param status - status of the executions of the current run, which every run starts anew
 */
export type TaskRepeatStrategy<
  Result = any,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
> = (
  status: Status,
) => void | undefined | null | TaskRepeatStrategyBefore<Result, Status>

export type TaskFuncOptions = {
  readonly abortSignal: IAbortSignalFast
  readonly clock: IClock
  readonly isFirst: boolean
}

export type TaskFunc<Args = ArgsDefault, Result = void> = (
  args: Args,
  options: TaskFuncOptions,
) => PromiseLikeOrValue<Result>

// For migration:
// To replace toThrottled use TaskThrottled
// To replace scheduleTaskInterval use TaskRepeated
// To replace scheduleSync use promiseAllWait
// To replace scheduleSync onError use subscribe
