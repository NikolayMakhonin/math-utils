import { isWeakKey } from './isWeakKey'

/**
 * Like WeakSet, but takes values of any type. It holds a value weakly if it is an object or a function, as WeakSet
 * does, and holds every other value strongly, as Set does, also a symbol
 */
export interface IWeakOrSet<T> {
  has(value: T): boolean
  add(value: T): this
  delete(value: T): boolean
}

export class WeakOrSet<T> implements IWeakOrSet<T> {
  private readonly _strong = new Set<T>()
  private readonly _weak = new WeakSet<T & object>()

  has(value: T): boolean {
    return isWeakKey(value) ? this._weak.has(value) : this._strong.has(value)
  }

  add(value: T): this {
    if (isWeakKey(value)) {
      this._weak.add(value)
    } else {
      this._strong.add(value)
    }
    return this
  }

  delete(value: T): boolean {
    return isWeakKey(value)
      ? this._weak.delete(value)
      : this._strong.delete(value)
  }
}
