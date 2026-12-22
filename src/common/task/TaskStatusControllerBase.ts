import {
  AbortControllerReusable,
  type AbortControllerReusableOptions,
} from '../async/abort/AbortControllerReusable'
import { type IClock, clockReal } from 'src/common/time/clock'
import type {
  ITaskStatus,
  SuccessPredicateResult,
  TaskStatusBase,
  TaskSuccessPredicate,
} from './types'
import { type ISubject, type Listener, Subject } from '../rx'
import type { Unsubscribe } from '../types'
import type { IAbortSignalFast } from '@flemist/abort-controller-fast'
import type { PromiseLikeOrValue } from '../types/common'
import { ManualPromise } from '../async/promise/ManualPromise'
import { EMPTY_FUNC } from 'src/common/constants'

/**
 * Runs the executions of a task and reports its status, as ITaskStatus describes it.
 * An error that a listener of the status throws is logged, and changes neither what the task does nor what the other listeners get
 */
export interface ITaskStatusControllerBase<
  Result = void,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
> extends ITaskStatus<Result, Status> {
  /**
   * Starts a run that executes func, or returns the promise of the run in progress while status.isRunning is true.
   * A call that a listener makes during the report of the end of a run starts a new run as well,
   * and the listeners get its start right after that report.
   * The run executes func again while hasPendingRun returns true when func ends and abortSignal is not aborted,
   * so that a run requested between the end of func and the report of the end gets an execution.
   * An abort() aborts the signal of the execution in progress and replaces abortSignal by a fresh signal,
   * which the next execution of the run gets as status.abortSignal.
   * An abort() that a listener makes during the report of the start of a run comes before func is called,
   * so the first execution of that run fails with the abort reason, and func is not called for it.
   * hasPendingRun must stop reporting the calls of run() whose executions an abort() cancels.
   * The argument of func is true exclusively for the first call of func by this controller
   */
  run(
    func: (isFirst: boolean) => PromiseLikeOrValue<Result>,
    hasPendingRun?: null | (() => boolean),
  ): Promise<Result>
  /** Waits for the end of the run in progress, whatever its result */
  wait(): Promise<void>
  abort(reason?: any): void
  readonly abortSignal: IAbortSignalFast
  readonly clock: IClock
}

export type TaskStatusControllerBaseOptions<Result = void> =
  AbortControllerReusableOptions & {
    clock?: null | IClock
    successPredicate?: null | TaskSuccessPredicate<
      Result,
      TaskStatusBase<Result>
    >
  }

export function taskSuccessPredicateDefault<T>(
  status: TaskStatusBase<T>,
): true | SuccessPredicateResult {
  if (status.timeLastEnd != null && !status.lastHasError) {
    return true
  }
  return { reason: status.lastError }
}

export class TaskStatusControllerBase<
  Result = void,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
> implements ITaskStatusControllerBase<Result, Status> {
  readonly #options: undefined | null | TaskStatusControllerBaseOptions<Result>
  readonly #abortController: AbortControllerReusable
  readonly #events: ISubject<Status>
  readonly #clock: IClock
  #status: Status
  /** The promise of the last run, which is the run in progress while status.isRunning is true */
  #runPromise: Promise<Result> = null!
  /** Whether the status reports to its listeners at this moment */
  #isReporting: boolean = false
  /**
   * Whether the next execution is the first one of this controller.
   * The field timeFirstStart of the status cannot tell it,
   * because a run aborted during the report of its start executes nothing
   */
  #isFirstExecution: boolean = true

  constructor(
    initialStatus: Omit<
      Status,
      | 'timeFirstStart'
      | 'isRunning'
      | 'isAborted'
      | 'timeLastStartCompleted'
      | 'timeLastStart'
      | 'timeLastEnd'
      | 'timeLastSuccess'
      | 'timeLastFailed'
      | 'lastFailedReason'
      | 'lastHasError'
      | 'totalStarts'
      | 'lastError'
      | 'lastResult'
      | 'lastSuccessRuns'
      | 'lastFailedRuns'
      | 'timeLastFailedRunsStart'
      | 'abortSignal'
      | 'clock'
    >,
    options: undefined | null | TaskStatusControllerBaseOptions<Result>,
  ) {
    this.#options = options
    this.#abortController = new AbortControllerReusable(this.#options)
    this.#clock = this.#options?.clock ?? clockReal
    this.#status = {
      abortSignal: this.#abortController.signal,
      clock: this.#clock,
      timeFirstStart: null,
      isRunning: false,
      isAborted: false,
      timeLastStartCompleted: null,
      timeLastStart: null,
      timeLastEnd: null,
      timeLastSuccess: null,
      timeLastFailed: null,
      lastFailedReason: undefined,
      lastHasError: false,
      totalStarts: 0,
      timeLastFailedRunsStart: null,
      ...initialStatus,
    } as Status
    this.#events = new Subject({
      emitLastEvent: true,
      hasLast: true,
      last: this.#status,
    })
    this.#abortController.subscribe(() => {
      this.report()
    })
  }

  get status(): Status {
    return this.#status
  }

  subscribe(listener: Listener<Status>): Unsubscribe {
    // The Subject stops delivering a status at a listener that throws.
    // Each listener gets its own catch, so that the other listeners still get every report
    return this.#events.subscribe(status => {
      try {
        void listener(status)
      } catch (error) {
        console.error(
          '[TaskStatusControllerBase][subscribe] a listener of the status failed',
          error,
        )
      }
    })
  }

  /**
   * Reports the status to its listeners.
   * A report asked for while they get another one comes after that one, when the status has changed meanwhile,
   * because the status emits no event inside another
   */
  private report(): void {
    if (this.#isReporting) {
      return
    }
    this.#isReporting = true
    try {
      let status: Status
      do {
        status = this.#status
        this.#events.emit(status)
      } while (status !== this.#status)
    } finally {
      this.#isReporting = false
    }
  }

  protected onStart(): void {
    const time = this.#clock.time.value()
    this.#status = {
      ...this.#status,
      abortSignal: this.#abortController.signal,
      isRunning: true,
      isAborted: this.#abortController.signal.aborted,
      timeFirstStart: this.#status.timeFirstStart ?? time,
      timeLastStart: time,
      totalStarts: this.#status.totalStarts + 1,
    }
    this.report()
  }

  protected onResult(result: Result): void {
    this.#status = {
      ...this.#status,
      isRunning: false,
      // The signal of the last execution, which stays aborted after an abort() during it,
      // while abort() replaces the signal of the controller by a fresh one
      isAborted: this.#status.abortSignal.aborted,
      timeLastStartCompleted: this.#status.timeLastStart,
      timeLastEnd: this.#clock.time.value(),
      lastHasError: false,
      lastError: undefined,
      lastResult: result,
    }
    this.applySuccessPredicate()
  }

  protected onError(error: any): void {
    this.#status = {
      ...this.#status,
      isRunning: false,
      isAborted: this.#status.abortSignal.aborted,
      timeLastStartCompleted: this.#status.timeLastStart,
      timeLastEnd: this.#clock.time.value(),
      lastHasError: true,
      lastError: error,
      lastResult: undefined,
    }
    this.applySuccessPredicate()
  }

  protected applySuccessPredicate(): void {
    const successPredicate =
      this.#options?.successPredicate ?? taskSuccessPredicateDefault
    const result = successPredicate(this.#status)
    if (result === true || result.success === true) {
      this.#status = {
        ...this.#status,
        timeLastSuccess: this.#status.timeLastEnd!,
        lastFailedReason: undefined,
        lastSuccessRuns: (this.#status.lastSuccessRuns ?? 0) + 1,
        lastFailedRuns: 0,
        timeLastFailedRunsStart: null,
      }
    } else {
      this.#status = {
        ...this.#status,
        timeLastFailed: this.#status.timeLastEnd!,
        lastFailedReason: result.reason,
        lastSuccessRuns: 0,
        lastFailedRuns: (this.#status.lastFailedRuns ?? 0) + 1,
        timeLastFailedRunsStart:
          this.#status.timeLastFailedRunsStart ??
          this.#status.timeLastStartCompleted,
      }
    }
    if (this.#abortController.signal.aborted) {
      // The signal stays aborted exclusively after the abort of the signal of the options,
      // and abort() then emits no event, so the end of the run is reported here
      this.report()
    } else {
      // Abort emits status event, so we don't need to emit it here
      this.abort()
    }
  }

  run(
    func: (isFirst: boolean) => PromiseLikeOrValue<Result>,
    hasPendingRun?: null | (() => boolean),
  ): Promise<Result> {
    if (this.#status.isRunning) {
      return this.#runPromise
    }
    const run = new ManualPromise<Result>()
    run.promise.catch(EMPTY_FUNC)
    // Set before func starts, so that every call during the run, also a call that func makes, gets this run
    this.#runPromise = run.promise
    this.onStart()
    void this.execute(func, hasPendingRun).then(run.resolve, run.reject)
    return run.promise
  }

  /**
   * Executes func, again while hasPendingRun returns true when an execution ends and abortSignal is not aborted,
   * and reports the end of the run by its last execution right after that check, with no wait between them,
   * so that no call of run() falls between the decision to end and the report
   */
  private async execute(
    func: (isFirst: boolean) => PromiseLikeOrValue<Result>,
    hasPendingRun: undefined | null | (() => boolean),
  ): Promise<Result> {
    let result: Result = null!
    let hasError: boolean
    let error: unknown
    while (true) {
      hasError = false
      try {
        // A listener of the status can abort the run during the report of its start, before func is called
        this.#status.abortSignal.throwIfAborted()
        const isFirst = this.#isFirstExecution
        this.#isFirstExecution = false
        result = await func(isFirst)
      } catch (err) {
        hasError = true
        error = err
      }
      // Every abort() replaces the signal of the controller by a fresh one,
      // so that signal is aborted here exclusively by the signal of the options, which ends the run.
      // An abort() cancels the planned executions through hasPendingRun instead,
      // which stops reporting the calls of run() before it, so that a call after it gets an execution
      if (this.#abortController.signal.aborted || !hasPendingRun?.()) {
        break
      }
      if (this.#status.abortSignal !== this.#abortController.signal) {
        // The execution for a call after an abort() gets the fresh signal of the controller,
        // because the signal of the execution before it stays aborted
        this.#status = {
          ...this.#status,
          abortSignal: this.#abortController.signal,
        }
      }
    }
    if (hasError) {
      this.onError(error)
      throw error
    }
    this.onResult(result)
    return result
  }

  wait(): Promise<void> {
    if (!this.#status.isRunning) {
      return Promise.resolve()
    }
    return this.#runPromise.then(EMPTY_FUNC, EMPTY_FUNC)
  }

  abort(reason?: any): void {
    this.#abortController.abort(reason)
  }

  get abortSignal(): IAbortSignalFast {
    return this.#abortController.signal
  }

  get clock(): IClock {
    return this.#clock
  }
}
