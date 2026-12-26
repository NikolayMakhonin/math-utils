import { type IAbortSignalFast } from '@flemist/abort-controller-fast'
import { ManualPromise } from 'src/common/async/promise/ManualPromise'
import { promiseToAbortable } from 'src/common/async/abort/promiseToAbortable'
import { type Priority } from 'src/common/async/priority/Priority'
import type { PromiseOrValue } from 'src/common/types/common'
import {
  type IPriorityQueue,
  PriorityQueue,
} from 'src/common/async/priority-queue'
import { checkPoolCount } from './checkPoolCount'

/**
 * A counting semaphore. It has a number of slots. Callers hold slots while they use a shared resource, so that only a
 * limited number of them use it at the same time. A count of slots is an integer >= 0, and canHold, hold, and release
 * throw for any other count.
 * An empty pool can hold any count, also more than heldCountMax. So a caller that needs more slots than the pool has
 * gets them when nobody else holds any
 */
export interface IPool {
  /** The queue in which the calls of poolWait for this pool wait for their turn */
  readonly priorityQueue: IPriorityQueue
  /** How many slots the pool has */
  readonly heldCountMax: number
  readonly heldCount: number
  /** How many slots are free */
  readonly holdAvailable: number
  /** The largest count that release can give back */
  readonly releaseAvailable: number

  /** Tells whether the method hold would hold count slots now */
  canHold(count: number): boolean
  /** Holds count slots and gives true, or holds none and gives false */
  hold(count: number): boolean
  /**
   * Gives back count held slots and returns count. If count is above releaseAvailable, it throws. With dontThrow, it
   * gives back and returns releaseAvailable then
   */
  release(count: number, dontThrow?: null | boolean): PromiseOrValue<number>

  /**
   * Waits for the next release of slots. After it, canHold can give true for a count for which it gave false before. An
   * empty pool returns undefined at once. An abort rejects the promise with the reason of the abort
   */
  tick(abortSignal?: null | IAbortSignalFast): PromiseOrValue<void>
}

export class Pool implements IPool {
  readonly #heldCountMax: number
  #heldCount = 0
  #priorityQueue: IPriorityQueue | null = null
  #tickPromise: ManualPromise | null = null

  constructor(heldCountMax: number) {
    if (!Number.isInteger(heldCountMax) || heldCountMax < 0) {
      throw new Error(
        `[Pool][constructor] heldCountMax (${heldCountMax}) should be an integer >= 0`,
      )
    }
    this.#heldCountMax = heldCountMax
  }

  get priorityQueue(): IPriorityQueue {
    // The constructor does not create it, because poolRunBase makes two pools per call, and nobody uses their queues.
    // With a queue for each of them, a call of poolRunThrow took 16 to 30% more time in Node.js 22
    this.#priorityQueue ??= new PriorityQueue()
    return this.#priorityQueue
  }

  get heldCountMax() {
    return this.#heldCountMax
  }

  get heldCount() {
    return this.#heldCount
  }

  get holdAvailable() {
    return Math.max(0, this.#heldCountMax - this.#heldCount)
  }

  get releaseAvailable() {
    return this.#heldCount
  }

  canHold(count: number): boolean {
    checkPoolCount(count, '[Pool][canHold]')
    return this.#heldCount === 0 || count <= this.holdAvailable
  }

  hold(count: number): boolean {
    checkPoolCount(count, '[Pool][hold]')
    const heldCount = this.#heldCount
    if (heldCount !== 0 && count > this.holdAvailable) {
      return false
    }
    this.#heldCount = heldCount + count
    return true
  }

  release(count: number, dontThrow?: null | boolean): number {
    checkPoolCount(count, '[Pool][release]')
    const heldCount = this.#heldCount
    // Two shorter forms made a hold with its release slower in Node.js 22: Math.min in place of the first branches by 6
    // to 12%, and #tickPromise set to null without the check that it holds a promise by 14%
    let releasedCount = count
    if (count > heldCount) {
      if (!dontThrow) {
        throw new Error(
          `[Pool][release] count (${count}) > releaseAvailable (${heldCount})`,
        )
      }
      releasedCount = heldCount
    }
    if (releasedCount > 0) {
      this.#heldCount = heldCount - releasedCount
      if (this.#tickPromise) {
        this.#tickPromise.resolve()
        this.#tickPromise = null
      }
    }
    return releasedCount
  }

  tick(abortSignal?: null | IAbortSignalFast): PromiseOrValue<void> {
    if (this.#heldCount === 0) {
      return undefined
    }
    this.#tickPromise ??= new ManualPromise()
    return promiseToAbortable(abortSignal, this.#tickPromise.promise)
  }
}

type PoolWaitArgs = {
  pool: IPool
  /** How many slots the call waits for */
  count: number
  /**
   * How many slots the call holds at the end of its wait: count slots with true, or the given number. Without hold, it
   * holds none, so another caller can take the free slots first
   */
  hold?: null | boolean | number
  priority?: null | Priority
  /** An abort ends the wait. The promise then rejects with the reason of the abort */
  abortSignal?: null | IAbortSignalFast
}

/**
 * Waits until the pool can hold count slots, and then holds as many as the option hold says. The calls for one pool take
 * turns in its priorityQueue. Once the turn of a call has come, all other calls wait until it has got its slots, also
 * those that need fewer slots or have a smaller priority
 */
export function poolWait({
  pool,
  count,
  hold,
  priority,
  abortSignal,
}: PoolWaitArgs): Promise<void> {
  return pool.priorityQueue.run(
    async () => {
      while (!poolTryHold(pool, count, hold)) {
        // eslint-disable-next-line no-await-in-loop -- The next try makes sense only after a release
        await pool.tick(abortSignal)
      }
    },
    priority,
    abortSignal,
  )
}

/** Does what poolWait waits for, or gives false and holds nothing if the slots for it are not free */
function poolTryHold(
  pool: IPool,
  count: number,
  hold: null | undefined | boolean | number,
): boolean {
  if (hold === true) {
    return pool.hold(count)
  }
  return (
    pool.canHold(count) && (hold == null || hold === false || pool.hold(hold))
  )
}
