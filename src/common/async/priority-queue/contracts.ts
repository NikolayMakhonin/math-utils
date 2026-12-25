import type { IAbortSignalFast } from '@flemist/abort-controller-fast'
import type { Priority } from 'src/common/async/priority/Priority'
import type { PromiseLikeOrValue } from 'src/common/types/common'

/** A function that has not started yet, with the switch that lets it start */
export type PriorityQueueTask<T> = {
  /** Like the promise that run of IPriorityQueue returns */
  readonly result: Promise<T>
  /** Lets the function start, or with false holds it back again. It changes nothing after the start or an abort */
  readonly setReadyToRun: (readyToRun: boolean) => void
}

/** A function for a queue. It gets the abort signal of its call */
export type PriorityQueueRunFunc<T> = (
  abortSignal?: null | IAbortSignalFast,
) => PromiseLikeOrValue<T>

export interface IPriorityQueue {
  /**
   * Runs func when its turn comes, and gives its result or its error. Without func, the promise resolves with null at
   * that turn. An abort before the start rejects with the reason of the signal, and func never runs. After the start,
   * func alone decides what an abort does
   */
  run<T>(
    func: PriorityQueueRunFunc<T> | null | undefined,
    priority?: null | Priority,
    abortSignal?: null | IAbortSignalFast,
  ): Promise<T>
}

export interface IPriorityQueueRunTask {
  /**
   * Like run of IPriorityQueue, but func waits until setReadyToRun(true) of the task. Other functions run meanwhile, and
   * the task then takes the turn that this call and its priority give it
   */
  runTask<T>(
    func: PriorityQueueRunFunc<T> | null | undefined,
    priority?: null | Priority,
    abortSignal?: null | IAbortSignalFast,
  ): PriorityQueueTask<T>
}
