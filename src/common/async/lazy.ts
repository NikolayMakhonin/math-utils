import type {
  PromiseLikeOrValue,
  PromiseOrValue,
} from 'src/common/types/common'
import { isPromiseLike } from './promise/isPromiseLike'
import { promiseLikeToPromise } from './promise/promiseLikeToPromise'

/** A value that is computed when it is needed */
export interface ILazy<T = void> {
  /** Gives the value, or a promise while it is not there yet */
  run(): PromiseOrValue<T>
}

type PersistOptions = {
  /**
   * Keeps the value of func, so that every later run returns it without calling func.
   * Without it, a run calls func again once the previous call has ended
   */
  persistValue?: null | boolean
  /**
   * Keeps the error of func, thrown or rejected, so that every later run fails with it
   * without calling func. Without it, the run after a failed one calls func again
   */
  persistError?: null | boolean
}

export type LazyOptions<T> = PersistOptions & {
  func: () => PromiseLikeOrValue<T>
}

/**
 * Calls func when a run needs it, and gives what func gives. While a promise of func is pending, every run gives that
 * one promise and calls nothing. The options tell what stays for the runs after it
 */
export class Lazy<T = void> implements ILazy<T> {
  readonly #options: LazyOptions<T>
  readonly #keptResult = new SingleKeptResult<T>()

  constructor(options: LazyOptions<T>) {
    this.#options = options
  }

  run(): PromiseOrValue<T> {
    const keptResult = this.#keptResult
    const { result } = keptResult
    if (keptResult.isReturnable) {
      return result as PromiseOrValue<T>
    }
    if (result instanceof ResultOnRun) {
      return result.get()
    }
    let value: PromiseLikeOrValue<T>
    try {
      value = this.#options.func()
    } catch (error) {
      if (this.#options.persistError) {
        keepThrownError(keptResult, null, error)
      }
      throw error
    }
    return keepValueByOptions(keptResult, null, value, this.#options)
  }

  /**
   * Makes the next runs give value, as if func had given it, so the error of a promise stays only with persistError.
   * A run that is pending gives its own result to its callers, and value stays after it. Throws without persistValue
   */
  set(value: PromiseOrValue<T>): void {
    if (!this.#options.persistValue) {
      throw new Error('[Lazy][set] Cannot set value when persistValue is false')
    }
    setValueOfNextRuns(this.#keptResult, null, value, this.#options)
  }
}

/** Like ILazy, but with a value of its own for each id */
export interface ILazyWithId<Id, Result = void> {
  /** Gives the value of id, or a promise while it is not there yet */
  run(id: Id): PromiseOrValue<Result>
}

export type LazyWithIdOptions<Id, Result> = PersistOptions & {
  func: (id: Id) => PromiseLikeOrValue<Result>
}

/** Like Lazy, but the runs of each id share a result of their own. Ids are compared as the keys of a Map */
export class LazyWithId<Id, Result = void> implements ILazyWithId<Id, Result> {
  readonly #options: LazyWithIdOptions<Id, Result>
  readonly #keptResults = new Map<Id, KeptResult<Result>>()

  constructor(options: LazyWithIdOptions<Id, Result>) {
    this.#options = options
  }

  run(id: Id): PromiseOrValue<Result> {
    const keptResults = this.#keptResults
    const result = keptResults.get(id)
    // Undefined means no result or a kept undefined, which only has() tells apart. With != null in place of
    // !== undefined, the run of a kept value took 4 to 12% more time
    if (
      result !== undefined ||
      (this.#options.persistValue && keptResults.has(id))
    ) {
      return result instanceof ResultOnRun
        ? result.get()
        : (result as PromiseOrValue<Result>)
    }
    let value: PromiseLikeOrValue<Result>
    try {
      value = this.#options.func(id)
    } catch (error) {
      if (this.#options.persistError) {
        keepThrownError(keptResults, id, error)
      }
      throw error
    }
    return keepValueByOptions(keptResults, id, value, this.#options)
  }

  /** Like set of Lazy, for the runs of id */
  set(id: Id, value: PromiseOrValue<Result>): void {
    if (!this.#options.persistValue) {
      throw new Error(
        '[LazyWithId][set] Cannot set value when persistValue is false',
      )
    }
    setValueOfNextRuns(this.#keptResults, id, value, this.#options)
  }
}

/**
 * Makes a function that calls func once and then always gives its value, without a promise once the value is there.
 * After an error of func, the next call runs func again
 */
export function toLazyFunc<T>(
  func: () => PromiseLikeOrValue<T>,
): () => PromiseOrValue<T> {
  const lazy = new Lazy({ func, persistValue: true })
  return () => lazy.run()
}

// The results that the runs give without calling func. LazyWithId has a Map of them, Lazy a SingleKeptResult
interface IKeptResults<Id, T> {
  get(id: Id): KeptResult<T> | undefined
  set(id: Id, result: KeptResult<T>): unknown
  delete(id: Id): unknown
}

// A value, a promise until it ends, a rejected promise, which persistError keeps, or a ResultOnRun
type KeptResult<T> = PromiseOrValue<T> | ResultOnRun<T>

// A result that only a run can give: it throws the error that func threw, or takes a promise given to set. A class
// tells it apart from every value of func, which can be a function too
class ResultOnRun<T> {
  readonly get: () => PromiseOrValue<T>

  constructor(get: () => PromiseOrValue<T>) {
    this.get = get
  }
}

// Like a Map with one entry, whose key does not matter
class SingleKeptResult<T> implements IKeptResults<null, T> {
  // Whether a run can return result as it is, because it is no ResultOnRun. With instanceof in the run in place of this
  // flag, the run of a kept value took 19 to 92% more time
  isReturnable = false
  result: KeptResult<T> | undefined = undefined

  get(): KeptResult<T> | undefined {
    return this.result
  }

  set(_id: null, result: KeptResult<T>): void {
    this.isReturnable = !(result instanceof ResultOnRun)
    this.result = result
  }

  delete(): void {
    this.isReturnable = false
    this.result = undefined
  }
}

function keepThrownError<Id, T>(
  keptResults: IKeptResults<Id, T>,
  id: Id,
  error: unknown,
): void {
  keptResults.set(
    id,
    new ResultOnRun<T>(() => {
      throw error
    }),
  )
}

function setValueOfNextRuns<Id, T>(
  keptResults: IKeptResults<Id, T>,
  id: Id,
  value: PromiseOrValue<T>,
  options: PersistOptions,
): void {
  if (isPromiseLike(value)) {
    leavePromiseToNextRun(keptResults, id, value, options)
  } else {
    keptResults.set(id, value)
  }
}

// The next run takes the promise like a promise of func, which makes a new promise in keepPromiseThenResult. Nobody
// would hold that new promise here, so its error would be reported as an unhandled rejection, also when the caller of
// set handles the error of its own promise
function leavePromiseToNextRun<Id, T>(
  keptResults: IKeptResults<Id, T>,
  id: Id,
  promise: PromiseLike<T>,
  options: PersistOptions,
): void {
  keptResults.set(
    id,
    new ResultOnRun(() =>
      keepValueByOptions(keptResults, id, promise, options),
    ),
  )
}

// eslint-disable-next-line sonarjs/function-return-type -- It gives a value without a promise as it is, by design
function keepValueByOptions<Id, T>(
  keptResults: IKeptResults<Id, T>,
  id: Id,
  value: PromiseLikeOrValue<T>,
  options: PersistOptions,
): PromiseOrValue<T> {
  if (isPromiseLike(value)) {
    return keepPromiseThenResult(
      keptResults,
      id,
      promiseLikeToPromise(value),
      options,
    )
  }
  if (options.persistValue) {
    keptResults.set(id, value)
  }
  return value
}

// Keeps the promise until it ends, and after that its value or its error as options tell. The id can have another
// result by then, from a call of set, which has to stay
function keepPromiseThenResult<Id, T>(
  keptResults: IKeptResults<Id, T>,
  id: Id,
  promiseSource: Promise<T>,
  options: PersistOptions,
): Promise<T> {
  const promise = promiseSource.then(
    value => {
      if (!options.persistValue) {
        // Set throws without persistValue, so the id still has this promise
        keptResults.delete(id)
      } else if (keptResults.get(id) === promise) {
        keptResults.set(id, value)
      }
      return value
    },
    (error: unknown) => {
      if (keptResults.get(id) === promise && !options.persistError) {
        keptResults.delete(id)
      }
      throw error
    },
  )
  keptResults.set(id, promise)
  return promise
}
