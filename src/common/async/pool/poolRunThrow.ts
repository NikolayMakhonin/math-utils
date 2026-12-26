import type {
  PromiseLikeOrValue,
  PromiseOrValue,
} from 'src/common/types/common'
import { PoolHoldError } from './PoolHoldError'
import type { PoolRunArgs } from './poolRunBase'
import { poolRunBase } from './poolRunBase'

/**
 * Like poolRunWait, but it never waits for the pool. If the pool cannot hold count slots now, it throws PoolHoldError.
 * If func returns no promise, the result comes without a promise too
 */
export function poolRunThrow<Result>(
  args: PoolRunArgs<PromiseLike<Result>>,
): Promise<Result>
export function poolRunThrow<Result>(
  args: PoolRunArgs<PromiseLikeOrValue<Result>>,
): PromiseOrValue<Result>
export function poolRunThrow<Result>({
  pool,
  count,
  func,
  abortSignal,
}: PoolRunArgs<PromiseLikeOrValue<Result>>): PromiseOrValue<Result> {
  if (pool != null && !pool.hold(count)) {
    throw new PoolHoldError(count)
  }
  return poolRunBase({ pool, func, abortSignal, init: () => count })
}
