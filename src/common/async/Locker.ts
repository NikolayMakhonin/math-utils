import { promiseLikeToPromise } from './promise/promiseLikeToPromise'
import type {
  PromiseLikeOrValue,
  PromiseOrValue,
} from 'src/common/types/common'
import { isPromiseLike } from './promise/isPromiseLike'

export type LockFunc = {
  <T>(handler: () => PromiseLike<T>): Promise<T>
  <T>(handler: () => PromiseLikeOrValue<T>): PromiseOrValue<T>
}

/** A lock whose operations run one at a time, in the order of the calls */
export interface ILocker {
  /**
   * Runs handler as an operation after the end of all earlier ones, and gives its result. An operation ends when the
   * promise of its handler settles. While the lock is free, handler runs at once, and its result comes without a promise
   * when handler returns none.
   * An operation that waits for a later call of the same lock never ends, because the call waits for the operation
   */
  lock: LockFunc
  /** Whether an operation runs or waits for its turn */
  readonly hasQueued: boolean
}

export class Locker implements ILocker {
  // The last operation that runs or waits, null while the lock is free
  #last: Operation<null> | null = null
  readonly #free = () => {
    this.#last = null
  }

  get hasQueued(): boolean {
    return this.#last != null
  }

  lock<T>(handler: () => PromiseLike<T>): Promise<T>
  lock<T>(handler: () => PromiseLikeOrValue<T>): PromiseOrValue<T>
  lock<T>(handler: () => PromiseLikeOrValue<T>): PromiseOrValue<T> {
    const prev = this.#last
    const operation = { id: null, onEnd: this.#free }
    this.#last = operation
    return prev == null
      ? run(operation, handler)
      : runAfter(prev, operation, handler)
  }
}

export type LockWithIdFunc<Id> = {
  <T>(id: Id, handler: () => PromiseLike<T>): Promise<T>
  <T>(id: Id, handler: () => PromiseLikeOrValue<T>): PromiseOrValue<T>
}

/** Like ILocker, but with a lock of its own for each id. Ids are compared as the keys of a Map */
export interface ILockerWithId<Id> {
  /** Runs handler as lock of ILocker does, by the lock of id */
  lock: LockWithIdFunc<Id>
  /** Whether an operation with this id runs or waits for its turn */
  hasQueued(id: Id): boolean
}

export class LockerWithId<Id> implements ILockerWithId<Id> {
  // The last operation of each id that runs or waits. The lock of an id without one is free
  readonly #lastById = new Map<Id, Operation<Id>>()
  readonly #free = (operation: Operation<Id>) => {
    this.#lastById.delete(operation.id)
  }

  lock<T>(id: Id, handler: () => PromiseLike<T>): Promise<T>
  lock<T>(id: Id, handler: () => PromiseLikeOrValue<T>): PromiseOrValue<T>
  lock<T>(id: Id, handler: () => PromiseLikeOrValue<T>): PromiseOrValue<T> {
    const prev = this.#lastById.get(id)
    const operation = { id, onEnd: this.#free }
    this.#lastById.set(id, operation)
    return prev == null
      ? run(operation, handler)
      : runAfter(prev, operation, handler)
  }

  hasQueued(id: Id): boolean {
    return this.#lastById.has(id)
  }
}

type Operation<Id> = {
  // The id of its lock in LockerWithId, null in Locker
  id: Id
  // Frees the lock. A call that waits for this operation replaces it by the start of its own one
  onEnd: (operation: Operation<Id>) => void
}

// Runs handler as operation, after the end of prev
function runAfter<Id, T>(
  prev: Operation<Id>,
  operation: Operation<Id>,
  handler: () => PromiseLikeOrValue<T>,
): Promise<T> {
  return new Promise<Operation<Id>>(resolve => {
    prev.onEnd = resolve
  }).then(() => run(operation, handler))
}

// Runs handler as operation and calls onEnd after it. The general runWithFinally could do this too, but with it a call
// without a promise allocated 136 bytes in place of 40, and a call with a promise took up to 11% longer
// eslint-disable-next-line sonarjs/function-return-type -- It returns without a promise while handler returns no promise, by design
function run<Id, T>(
  operation: Operation<Id>,
  handler: () => PromiseLikeOrValue<T>,
): PromiseOrValue<T> {
  let result: T
  try {
    const resultOrPromise = handler()
    if (isPromiseLike(resultOrPromise)) {
      return endAfter(operation, promiseLikeToPromise(resultOrPromise))
    }
    result = resultOrPromise
  } catch (err) {
    operation.onEnd(operation)
    throw err
  }
  operation.onEnd(operation)
  return result
}

// Calls onEnd of operation after promise. The caller of lock gets a new promise, because the given one has handlers from
// here on, so its error would not be reported as unhandled when the caller ignores the result
function endAfter<Id, T>(
  operation: Operation<Id>,
  promise: Promise<T>,
): Promise<T> {
  return promise.then(
    result => {
      operation.onEnd(operation)
      return result
    },
    (err: unknown) => {
      operation.onEnd(operation)
      throw err
    },
  )
}
