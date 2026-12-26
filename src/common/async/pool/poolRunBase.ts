import { type IPool, Pool } from './Pool'
import type { IAbortSignalFast } from '@flemist/abort-controller-fast'
import type {
  PromiseLikeOrValue,
  PromiseOrValue,
} from 'src/common/types/common'
import { runWithFinally } from 'src/common/async/runWithFinally'
import { promiseLikeToPromise } from 'src/common/async/promise/promiseLikeToPromise'

export type PoolRunFuncArgs = {
  /**
   * A new empty pool with as many slots as the call holds, or null if the call has no pool. Parts of func can take slots
   * from it. If they waited for slots of the pool of the call, they could wait forever, because the call keeps its own
   * slots of that pool until func ends
   */
  holdPool: IPool | null
  abortSignal: IAbortSignalFast | null
  /** Gives back slots of the call before func ends. It is null if the call has no pool */
  release: IPool['release'] | null
}

export type PoolRunArgs<T> = {
  /** Without pool, func runs at once and with no limit */
  pool?: null | IPool
  /** How many slots of pool the call holds while func runs */
  count: number
  func: (args: PoolRunFuncArgs) => T
  abortSignal?: null | IAbortSignalFast
}

export type PoolRunBaseArgs<Result> = {
  /** Without pool, func runs at once, and init is not called */
  pool?: null | IPool
  func: (args: PoolRunFuncArgs) => PromiseLikeOrValue<Result>
  abortSignal?: null | IAbortSignalFast
  /** Holds slots of pool for the call, or finds them held already, and returns how many */
  init: () => PromiseLikeOrValue<number>
}

/**
 * Calls init, runs func with the slots that init has held, and gives these slots back when func has ended. If the pool
 * gives slots back with a delay, the result of func does not wait for it. If neither init nor func returns a promise,
 * the function returns or throws at once, without a promise
 */
export function poolRunBase<Result>({
  pool,
  func,
  abortSignal,
  init,
}: PoolRunBaseArgs<Result>): PromiseOrValue<Result> {
  if (pool == null) {
    return promiseLikeToPromise(
      func({
        holdPool: null,
        abortSignal: abortSignal ?? null,
        release: null,
      }),
    )
  }

  // The slots that this call still holds. It refuses a release of more slots, which the pool would take from other calls
  let heldSlots!: Pool
  return runWithFinally(
    init,
    heldCount => {
      heldSlots = new Pool(heldCount)
      heldSlots.hold(heldCount)
      return func({
        holdPool: new Pool(heldCount),
        abortSignal: abortSignal ?? null,
        release: (count, dontThrow) =>
          pool.release(heldSlots.release(count, dontThrow), dontThrow),
      })
    },
    () => {
      // Not awaited, because a pool such as TimeLimitPool releases with a delay, while the result of func is there
      void pool.release(heldSlots.release(heldSlots.heldCount))
    },
  )
}
