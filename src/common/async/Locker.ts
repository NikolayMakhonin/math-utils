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
   * Runs handler as an operation after the end of all earlier operations, and gives its result or its error. An
   * operation ends when its handler returns or throws, or, if the handler returns a promise, when this promise settles.
   * If no operation runs or waits, handler runs at once, and a result that is no promise comes back without a promise.
   * Never wait inside an operation for another call of the same lock. That call waits for the end of the operation, so
   * neither of them would ever end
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
  /** Like the method lock of ILocker, but with the lock of this id */
  lock: LockWithIdFunc<Id>
  /** Whether an operation with this id runs or waits for its turn */
  hasQueued(id: Id): boolean
}

export class LockerWithId<Id> implements ILockerWithId<Id> {
  // For each id, the last operation that runs or waits. The lock of an id that is not in this map is free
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
  // The function to call at the end of this operation. It frees the lock, or starts the next operation if one waits
  onEnd: (operation: Operation<Id>) => void
}

// Like the function run below, but first waits for the end of the operation prev
function runAfter<Id, T>(
  prev: Operation<Id>,
  operation: Operation<Id>,
  handler: () => PromiseLikeOrValue<T>,
): Promise<T> {
  return new Promise<Operation<Id>>(resolve => {
    prev.onEnd = resolve
  }).then(() => run(operation, handler))
}

// Runs handler, and calls onEnd of `operation` when handler has ended. The general runWithFinally could do this too.
// But with it, a call allocated 136 bytes in place of 40 when handler returned no promise, and took up to 11% longer
// when handler returned one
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

// Calls onEnd of `operation` when `promise` settles, and gives a new promise for the caller of lock. The given promise
// has handlers from here on. So if the caller got the given one and ignored its error, the platform would not report
// it. An ignored error of the new promise is reported as an unhandled rejection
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
