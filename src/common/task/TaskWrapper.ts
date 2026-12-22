import type { IAbortSignalFast } from '@flemist/abort-controller-fast'
import { type Listener } from 'src/common/rx'
import type { IClock } from 'src/common/time/clock'
import { EMPTY_FUNC } from 'src/common/constants'
import type { Unsubscribe } from 'src/common/types'
import type {
  ArgsDefault,
  ITaskArgs,
  ITaskBase,
  ITaskDelay,
  ITaskRepeat,
  ITaskRerun,
  TaskRunOptionsBase,
  TaskStatusBase,
} from './types'
import { type ITaskStatusControllerBase } from './TaskStatusControllerBase'

export type ITaskWrapperSource<
  Args = ArgsDefault,
  Result = void,
  RunOptions extends TaskRunOptionsBase = TaskRunOptionsBase,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
> = ITaskBase<Result, RunOptions, Status> &
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- together with ITaskBase, {} stands for a task with none of these capabilities
  (ITaskArgs<Args> | ITaskDelay | ITaskRepeat | ITaskRerun | {})

export interface ITaskWrapper<
  Args = ArgsDefault,
  Result = void,
  RunOptions extends TaskRunOptionsBase = TaskRunOptionsBase,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
>
  extends
    ITaskBase<Result, RunOptions, Status>,
    ITaskArgs<Args>,
    ITaskDelay,
    ITaskRepeat,
    ITaskRerun {
  readonly supportsArgs: boolean
  readonly supportsDelay: boolean
  readonly supportsRepeat: boolean
  readonly supportsRerun: boolean
}

export type TaskWrapperOptions<
  Result = void,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
> = {
  statusController: ITaskStatusControllerBase<Result, Status>
}

export class TaskWrapper<
  Args = ArgsDefault,
  Result = void,
  RunOptions extends TaskRunOptionsBase = TaskRunOptionsBase,
  Status extends TaskStatusBase<Result> = TaskStatusBase<Result>,
> implements ITaskWrapper<Args, Result, RunOptions, Status> {
  protected readonly _task: ITaskWrapperSource<Args, Result, RunOptions, Status>
  readonly #statusController: ITaskStatusControllerBase<Result, Status>
  readonly #supportsArgs: boolean
  readonly #supportsDelay: boolean
  readonly #supportsRepeat: boolean
  readonly #supportsRerun: boolean
  #runOptions: null | RunOptions = null
  #hasExecuted: boolean = false
  readonly #runInternal: () => Promise<Result>
  readonly #hasPendingRun: () => boolean
  readonly #waitIdleTask: () => Promise<void>

  constructor(
    task: ITaskWrapperSource<Args, Result, RunOptions, Status>,
    options: TaskWrapperOptions<Result, Status>,
  ) {
    this._task = task
    this.#statusController = options.statusController
    this.#supportsArgs = 'args' in task
    this.#supportsDelay = 'skipDelay' in task
    this.#supportsRepeat = 'skipRepeat' in task
    this.#supportsRerun = 'skipRerun' in task
    this.#runInternal = () => this.runInternal()
    this.#hasPendingRun = () => this.hasPendingRun()
    this.#waitIdleTask = () => this._task.waitIdle()
  }

  get supportsArgs(): boolean {
    return this.#supportsArgs
  }

  get supportsDelay(): boolean {
    return this.#supportsDelay
  }

  get supportsRepeat(): boolean {
    return this.#supportsRepeat
  }

  get supportsRerun(): boolean {
    return this.#supportsRerun
  }

  get args(): Args {
    if (!this.#supportsArgs) {
      throw new Error('[TaskWrapper] Wrapped task does not support args')
    }
    return (this._task as ITaskArgs<Args>).args
  }

  set args(value: Args) {
    if (!this.#supportsArgs) {
      throw new Error('[TaskWrapper] Wrapped task does not support args')
    }
    ;(this._task as ITaskArgs<Args>).args = value
  }

  get status(): Status {
    return this.#statusController.status
  }

  protected get statusInner(): Status {
    return this._task.status
  }

  /** Whether the run in progress has executed the wrapped task, so that an execution that it plans now is a rerun */
  protected get hasExecuted(): boolean {
    return this.#hasExecuted
  }

  abort(reason?: any): void {
    // The calls of run() before the abort get no execution any more,
    // so their options must not reach an execution of a later call
    this.#runOptions = null
    this._task.abort(reason)
    this.#statusController.abort(reason)
  }

  get abortSignal(): IAbortSignalFast {
    return this.#statusController.abortSignal
  }

  get clock(): IClock {
    return this.#statusController.clock
  }

  subscribe(listener: Listener<Status>): Unsubscribe {
    return this.#statusController.subscribe(listener)
  }

  protected runInternal(): Promise<Result> {
    this.#hasExecuted = true
    // The options of a call reach the wrapped task with its next execution only,
    // so that an option of a call, such as immediate, never repeats on the later executions
    const options = this.#runOptions
    this.#runOptions = null
    return this._task.run(options)
  }

  /**
   * Whether the wrapper owes an execution to a call of run() that no execution has served and no abort() has cancelled yet,
   * so that its run executes runInternal again instead of ending,
   * also for a call that came after runInternal ended and before the run reported its end
   */
  protected hasPendingRun(): boolean {
    return false
  }

  run(options?: null | RunOptions): Promise<Result> {
    if (!this.status.isRunning) {
      // This call starts a new run, which has executed nothing yet.
      // An earlier run can end without an execution, and the options of its call must not reach this run
      this.#hasExecuted = false
      this.#runOptions = null
    }
    // A call without options keeps the options of an earlier call until the next execution passes them on
    if (options != null) {
      this.#runOptions = options
    }
    if (this.abortSignal.aborted) {
      const rejected = Promise.reject(this.abortSignal.reason)
      rejected.catch(EMPTY_FUNC)
      return rejected
    }
    if (options?.immediate) {
      // This must come before the start of a new run, because its first execution can start at once.
      // A skipDelay() during that execution would remove the wait after it
      this.skipDelay()
    }
    return this.#statusController.run(this.#runInternal, this.#hasPendingRun)
  }

  wait(): Promise<void> {
    return this._task.wait()
  }

  waitIdle(): Promise<void> {
    // The run of this wrapper ends after the executions that it plans, a rerun included
    return this.#statusController.wait().then(this.#waitIdleTask)
  }

  skipDelay(): void {
    if (!this.#supportsDelay) {
      return
    }
    ;(this._task as ITaskDelay).skipDelay()
  }

  skipRepeat(): void {
    if (!this.#supportsRepeat) {
      return
    }
    ;(this._task as ITaskRepeat).skipRepeat()
  }

  skipRerun(): void {
    if (this.#hasExecuted) {
      // The calls of run() since the last execution wait for a rerun, which they no longer get,
      // so their options must not reach a later execution.
      // The first execution of a run is no rerun, so it keeps the options of its call
      this.#runOptions = null
    }
    if (!this.#supportsRerun) {
      return
    }
    ;(this._task as ITaskRerun).skipRerun()
  }
}
