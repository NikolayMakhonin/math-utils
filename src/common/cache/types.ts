import type {
  PromiseLikeOrValue,
  PromiseOrValue,
} from 'src/common/types/common'

/** A storage of values by their keys. It works like a Map, but each method can give a promise of its result */
export interface IStorage<Key, Value> {
  set(key: Key, value: Value): PromiseLikeOrValue<void>
  get(key: Key): PromiseLikeOrValue<Value | undefined>
  delete(key: Key): PromiseLikeOrValue<void>
  getKeys(): PromiseLikeOrValue<Key[]>
}

/** An IStorage that can also give all its keys and values at once */
export interface IStorageDb<Key, Value> extends IStorage<Key, Value> {
  getEntries(): PromiseLikeOrValue<ReadonlyMap<Key, Value>>
}

/** Keeps the values that a function gives for its inputs, so that the function need not run again for the same input */
export interface ICache<Input, Value> {
  /**
   * Gives the value that the cache keeps for the input. If it keeps none, it calls func with the input, keeps the value
   * of func, and gives it. If func throws, it throws this error. A cache can keep the error too, and then throws it for
   * later calls without a call of func.
   * A kept value can come from an earlier call, so all calls with the same input need a func that gives the same value
   */
  getOrCreate<T extends Value>(
    input: Input,
    func: (input: Input) => PromiseLikeOrValue<T>,
  ): PromiseOrValue<T>

  /** Removes the value or the error that the cache keeps for the input */
  delete(input: Input): PromiseOrValue<void>

  /** Removes all values and errors that the cache keeps */
  clear(): PromiseOrValue<void>
}

/** The data that a cache keeps about one of its values or errors. The dates have the form of Date.now() */
export type CacheStat = {
  /** Date when the value or error was created last time */
  dateModified: number
  /** Date when the cache gave the value or error last time, to the caller that created it or to a later one */
  dateUsed: number
  /** How much the value or error adds to the total size of the cache */
  size: number
  /** Whether the cache keeps an error and not a value. Default: false */
  hasError?: null | boolean
}

/** The stats of all values and errors that a cache keeps */
export interface ICacheStats<Key, Stat extends CacheStat> {
  /** Gives the sum of the sizes of all stats */
  getTotalSize(): PromiseLikeOrValue<number>

  /** Gives null if there is no stat for the key */
  get(key: Key): PromiseLikeOrValue<Stat | null>

  /** Sets the stat of the key, or removes it if statNew is null or undefined */
  set(key: Key, statNew: Stat | null | undefined): PromiseLikeOrValue<void>

  getEntries(): PromiseLikeOrValue<ReadonlyMap<Key, Stat>>
}
