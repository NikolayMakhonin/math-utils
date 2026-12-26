/** The error to throw when hold() of a pool returns false */
export class PoolHoldError extends Error {
  /** The number of slots that hold() was called with */
  readonly count: number

  constructor(count: number) {
    super(`[PoolHoldError] hold(${count}) failed`)
    // Without this call, instanceof PoolHoldError would be false when this class is compiled to ES5
    // see: https://github.com/Microsoft/TypeScript/wiki/Breaking-Changes#extending-built-ins-like-error-array-and-map-may-no-longer-work
    Object.setPrototypeOf(this, PoolHoldError.prototype)
    this.name = 'PoolHoldError'
    this.count = count
  }
}
