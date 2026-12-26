import { poolWait } from './Pool'
import { type Priority } from 'src/common/async/priority/Priority'
import type { PromiseLikeOrValue } from 'src/common/types/common'
import { type PoolRunArgs, poolRunBase } from './poolRunBase'

export type PoolRunWaitArgs<T> = PoolRunArgs<T> & {
  priority?: null | Priority
}

/**
 * Waits like poolWait until the pool can hold count slots, holds them while func runs, and gives them back when func has
 * ended. If the signal aborts during the wait, the promise rejects with the reason of the abort, and func does not run.
 * If the pool gives slots back with a delay, the result of func does not wait for it
 */
export async function poolRunWait<Result>({
  pool,
  count,
  func,
  priority,
  abortSignal,
}: PoolRunWaitArgs<PromiseLikeOrValue<Result>>): Promise<Result> {
  if (pool != null) {
    await poolWait({ pool, count, hold: true, priority, abortSignal })
  }
  return poolRunBase({ pool, func, abortSignal, init: () => count })
}
