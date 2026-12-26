import { type IAbortSignalFast } from '@flemist/abort-controller-fast'
import type { PromiseOrValue } from 'src/common/types/common'
import { type IPool } from './Pool'

/** Does what the given pool does. A class that extends it can change single members and keep the others */
export class PoolWrapper implements IPool {
  protected readonly _pool: IPool

  constructor(pool: IPool) {
    this._pool = pool
  }

  get priorityQueue() {
    return this._pool.priorityQueue
  }

  get heldCountMax(): number {
    return this._pool.heldCountMax
  }

  get heldCount(): number {
    return this._pool.heldCount
  }

  get holdAvailable(): number {
    return this._pool.holdAvailable
  }

  get releaseAvailable(): number {
    return this._pool.releaseAvailable
  }

  canHold(count: number): boolean {
    return this._pool.canHold(count)
  }

  hold(count: number): boolean {
    return this._pool.hold(count)
  }

  release(count: number, dontThrow?: null | boolean): PromiseOrValue<number> {
    return this._pool.release(count, dontThrow)
  }

  tick(abortSignal?: null | IAbortSignalFast): PromiseOrValue<void> {
    return this._pool.tick(abortSignal)
  }
}
