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
} from 'src/common/async/priority/Priority'
import type {
  IAbortSignalFast,
  IUnsubscribe,
} from '@flemist/abort-controller-fast'
import { EMPTY_FUNC } from 'src/common/constants'
import { isPromiseLike } from 'src/common/async/promise/isPromiseLike'
import { ManualPromise } from 'src/common/async/promise/ManualPromise'

/** Runs functions one at a time. IPriorityQueue describes their order */
export class PriorityQueue implements IPriorityQueue, IPriorityQueueRunTask {
  // Holds the items that are ready and wait for their turn, and gives the one that starts next. A task that is not
  // ready stays out of it. Otherwise each start would have to search for the next ready item, which is slow in a long
  // queue
  readonly #readyItems = new PairingHeap<QueueItem<unknown>>({
    lessThanFunc: startsBefore,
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
      priority,
      callNumber: this.#callsCount,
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
    // Waits for the end of the synchronous code that adds functions, so that all of them are in the queue before the
    // first one starts. This wait and the one in the loop are long enough for one more case. A function can be added
    // two microtasks after the first one and still start before it, if its priority is smaller. With
    // `await Promise.resolve()` in place of this line, that would work only one microtask after the first one
    await Promise.resolve().then(EMPTY_FUNC)

    /* eslint-disable no-await-in-loop -- The functions run one at a time */
    while (true) {
      // The code that awaits the result of a function can add its next function here, before the queue takes an item
      await Promise.resolve()

      const item = this.#readyItems.deleteMin()
      if (item == null) {
        this.#isRunning = false
        break
      }
      item.isWaiting = false
      item.node = null
      // Without this, a signal that lives longer than the function would keep the item in memory
      item.unsubscribe?.()

      const { func, abortSignal } = item
      // An abort takes its item out of the queue through the callback in #createItem. But the signal calls its
      // callbacks one after another and stops at the first one that throws. If that one was subscribed before the
      // callback in #createItem, the item is still in the queue after the abort and gets here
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

// One call of the method run or runTask
type QueueItem<T> = {
  readonly priority: Priority | null | undefined
  readonly callNumber: number
  readonly func: PriorityQueueRunFunc<T> | null | undefined
  readonly abortSignal: IAbortSignalFast | null
  readonly promise: Promise<T>
  // One queue holds items with results of different types, so an item of any type has to be assignable to
  // QueueItem<unknown>. TypeScript allows this only while resolve is written as a method, not as a property that holds
  // a function
  resolve(value: T): void
  reject(reason: unknown): void
  /** True until func starts or the abort signal aborts */
  isWaiting: boolean
  /** The node of the item in #readyItems, or null while the item is not there */
  node: PairingNode<QueueItem<unknown>> | null
  unsubscribe: IUnsubscribe | null
}

function startsBefore(a: QueueItem<unknown>, b: QueueItem<unknown>): boolean {
  const result = priorityCompare(a.priority, b.priority)
  return result === 0 ? a.callNumber < b.callNumber : result < 0
}
