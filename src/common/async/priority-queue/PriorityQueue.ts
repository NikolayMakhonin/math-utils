import type {
  IPriorityQueue,
  IPriorityQueueRunTask,
  PriorityQueueTask,
  PriorityQueueRunFunc,
} from './contracts'
import { PairingHeap, type PairingNode } from '@flemist/pairing-heap'
import {
  type Priority,
  priorityCompare,
  priorityCreate,
} from 'src/common/async/priority/Priority'
import type {
  IAbortSignalFast,
  IUnsubscribe,
} from '@flemist/abort-controller-fast'
import { EMPTY_FUNC } from 'src/common/constants'
import { isPromiseLike } from 'src/common/async/promise/isPromiseLike'
import { ManualPromise } from 'src/common/async/promise/ManualPromise'

/**
 * Runs functions one at a time. The lowest priority goes first, and equal priorities go in the order of their calls.
 * Functions that the same synchronous code adds are all in the queue before the first of them starts.
 * A call without a priority takes its number, 1 for the first call, as the first part of its priority, so it competes
 * with the first parts of the given priorities
 */
export class PriorityQueue implements IPriorityQueue, IPriorityQueueRunTask {
  // A task that is not ready to run stays out of it, so that the loop never searches for an item that can run
  readonly #readyItems = new PairingHeap<QueueItem<unknown>>({
    lessThanFunc: hasLowerPriority,
  })
  #callsCount = 0
  #isRunning = false

  run<T>(
    func: PriorityQueueRunFunc<T> | null | undefined,
    priority?: null | Priority,
    abortSignal?: null | IAbortSignalFast,
  ): Promise<T> {
    const item = this.#createItem(func, priority, abortSignal)
    this.#setReadyToRun(item, true)
    return item.promise
  }

  runTask<T>(
    func: PriorityQueueRunFunc<T> | null | undefined,
    priority?: null | Priority,
    abortSignal?: null | IAbortSignalFast,
  ): PriorityQueueTask<T> {
    const item = this.#createItem(func, priority, abortSignal)
    return {
      result: item.promise,
      setReadyToRun: readyToRun => {
        this.#setReadyToRun(item, readyToRun)
      },
    }
  }

  #createItem<T>(
    func: PriorityQueueRunFunc<T> | null | undefined,
    priority: Priority | null | undefined,
    abortSignal: IAbortSignalFast | null | undefined,
  ): QueueItem<T> {
    const { promise, resolve, reject } = new ManualPromise<T>()
    this.#callsCount++
    const item: QueueItem<T> = {
      // The call number as the last part keeps equal priorities in the order of the calls
      priority: priorityCreate(this.#callsCount, priority),
      func,
      abortSignal: abortSignal ?? null,
      promise,
      resolve,
      reject,
      isWaiting: true,
      node: null,
      unsubscribe: null,
    }
    if (abortSignal != null) {
      // A signal that is aborted already calls the callback at once
      item.unsubscribe = abortSignal.subscribe(reason => {
        this.#setReadyToRun(item, false)
        item.isWaiting = false
        reject(reason)
      })
    }
    return item
  }

  #setReadyToRun(item: QueueItem<unknown>, readyToRun: boolean): void {
    if (!readyToRun) {
      if (item.node != null) {
        this.#readyItems.delete(item.node)
        item.node = null
      }
      return
    }
    if (!item.isWaiting || item.node != null) {
      return
    }
    item.node = this.#readyItems.add(item)
    if (!this.#isRunning) {
      this.#isRunning = true
      void this.#runReadyItems()
    }
  }

  async #runReadyItems(): Promise<void> {
    // Lets the synchronous code fill the queue before the first run, so that the runs go in the order of the
    // priorities. Tests show that only this long form interrupts it reliably
    await Promise.resolve().then(EMPTY_FUNC)

    /* eslint-disable no-await-in-loop -- The functions run one at a time */
    while (true) {
      // The code that waits for the end of a run can add its next one before the loop takes an item
      await Promise.resolve()

      const item = this.#readyItems.deleteMin()
      if (item == null) {
        this.#isRunning = false
        break
      }
      item.isWaiting = false
      item.node = null
      // A signal that outlives the run would keep the item until it aborts
      item.unsubscribe?.()

      const { func, abortSignal } = item
      // An abort takes its item out of the queue, unless an earlier subscriber of the signal throws
      if (abortSignal?.aborted) {
        item.reject(abortSignal.reason)
        continue
      }
      try {
        const result = func == null ? null : func(abortSignal)
        item.resolve(isPromiseLike(result) ? await result : result)
      } catch (error) {
        item.reject(error)
      }
    }
    /* eslint-enable no-await-in-loop */
  }
}

// A call of run or runTask
type QueueItem<T> = {
  readonly priority: Priority
  readonly func: PriorityQueueRunFunc<T> | null | undefined
  readonly abortSignal: IAbortSignalFast | null
  readonly promise: Promise<T>
  // A method, because TypeScript compares its parameter loosely, so one queue can hold items with results of every type
  resolve(value: T): void
  reject(reason: unknown): void
  /** Whether func can still start: it has not started yet, and no abort has come */
  isWaiting: boolean
  /** The place of a ready item in the queue */
  node: PairingNode<QueueItem<unknown>> | null
  unsubscribe: IUnsubscribe | null
}

function hasLowerPriority(
  a: QueueItem<unknown>,
  b: QueueItem<unknown>,
): boolean {
  return priorityCompare(a.priority, b.priority) < 0
}
