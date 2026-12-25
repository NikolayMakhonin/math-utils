import type { IAbortSignalFast } from '@flemist/abort-controller-fast'
import type { Priority } from 'src/common/async/priority/Priority'
import type { PromiseLikeOrValue } from 'src/common/types/common'

/** A function that was added to a queue, but cannot start before setReadyToRun(true) */
export type PriorityQueueTask<T> = {
  /** Like the promise that the method run of IPriorityQueue returns */
  readonly result: Promise<T>
  /**
   * With true, lets the function start when its turn comes. With false, holds it back until the next call with true. A
   * call changes nothing once the function has started or its abort signal has aborted
   */
  readonly setReadyToRun: (readyToRun: boolean) => void
}

/** A function for a queue. The queue passes it the abort signal with which it was added, or null if there was none */
export type PriorityQueueRunFunc<T> = (
  abortSignal?: null | IAbortSignalFast,
) => PromiseLikeOrValue<T>

/**
 * Runs functions one at a time. When several functions wait, the one with the smallest priority starts first, so -1
 * goes before 0, and 0 before 1. A function without a priority has the priority 0. Functions with equal priorities
 * start in the order in which they were added.
 * A function never starts while the synchronous code that adds it still runs. So the first function that this code adds
 * does not get ahead of one that it adds later with a smaller priority
 */
export interface IPriorityQueue {
  /**
   * Adds func to the queue. The promise gives the result of func, or rejects with its error. Without func, it gives
   * null when its turn comes.
   * If abortSignal aborts before func starts, the promise rejects at once with the reason of the abort, and func never
   * runs. After func has started, the queue ignores an abort, so only func itself can react to it
   */
  run<T>(
    func: PriorityQueueRunFunc<T> | null | undefined,
    priority?: null | Priority,
    abortSignal?: null | IAbortSignalFast,
  ): Promise<T>
}

export interface IPriorityQueueRunTask {
  /**
   * Like the method run of IPriorityQueue, but func cannot start before the call setReadyToRun(true) of the returned
   * task. Until then, the other functions of the queue run without waiting for it. Among equal priorities, the order of
   * the calls of run and runTask counts, not the order in which the tasks became ready
   */
  runTask<T>(
    func: PriorityQueueRunFunc<T> | null | undefined,
    priority?: null | Priority,
    abortSignal?: null | IAbortSignalFast,
  ): PriorityQueueTask<T>
}
