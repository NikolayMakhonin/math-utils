import { isWeakKey } from './isWeakKey'

/**
 * Like WeakMap, but takes keys of any type. It holds a key weakly if it is an object or a function, as WeakMap does,
 * and holds every other key strongly, as Map does, also a symbol
 */
export interface IWeakOrMap<Key, Value> {
  get(key: Key): Value | undefined
  has(key: Key): boolean
  set(key: Key, value: Value): this
  delete(key: Key): boolean
}

export class WeakOrMap<Key, Value> implements IWeakOrMap<Key, Value> {
  private readonly _strong = new Map<Key, Value>()
  private readonly _weak = new WeakMap<Key & object, Value>()

  get(key: Key): Value | undefined {
    return isWeakKey(key) ? this._weak.get(key) : this._strong.get(key)
  }

  has(key: Key): boolean {
    return isWeakKey(key) ? this._weak.has(key) : this._strong.has(key)
  }

  set(key: Key, value: Value): this {
    if (isWeakKey(key)) {
      this._weak.set(key, value)
    } else {
      this._strong.set(key, value)
    }
    return this
  }

  delete(key: Key): boolean {
    return isWeakKey(key) ? this._weak.delete(key) : this._strong.delete(key)
  }
}
