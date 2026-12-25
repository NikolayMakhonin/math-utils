import { isWeakKey } from './isWeakKey'
import { type IWeakOrMap, WeakOrMap } from './WeakOrMap'

type HeldKey<Key> = Key | WeakRef<Key & object>

/**
 * Like WeakOrMap, but holds a value weakly too if it is an object or a function. When the garbage collector has
 * collected such a value, `get` returns undefined for its key, `has` returns false, and the map deletes the entry
 */
export class WeakOrMapFull<Key, Value> implements IWeakOrMap<Key, Value> {
  private readonly _entries = new WeakOrMap<
    Key,
    Value | WeakRef<Value & object>
  >()
  // The methods set and delete unregister the value of each entry that they replace or delete, so the registry calls
  // back exclusively for a value that its entry still holds
  private readonly _registry = new FinalizationRegistry<HeldKey<Key>>(
    heldKey => {
      let key: Key
      if (heldKey instanceof WeakRef) {
        const deref = heldKey.deref()
        if (deref == null) {
          // The entry of a collected key is gone together with the key
          return
        }
        key = deref
      } else {
        key = heldKey
      }
      this._entries.delete(key)
    },
  )

  get(key: Key): Value | undefined {
    const entry = this._entries.get(key)
    if (entry instanceof WeakRef) {
      return entry.deref()
    }
    return entry
  }

  has(key: Key): boolean {
    const entry = this._entries.get(key)
    if (entry instanceof WeakRef) {
      // The value can be collected already while its entry is still here, because the registry calls back some time
      // later
      return entry.deref() != null
    }
    return this._entries.has(key)
  }

  set(key: Key, value: Value): this {
    const prev = this._entries.get(key)
    if (prev instanceof WeakRef) {
      this._registry.unregister(prev)
    }
    if (isWeakKey(value)) {
      const ref = new WeakRef(value)
      this._entries.set(key, ref)
      const heldKey: HeldKey<Key> = isWeakKey(key) ? new WeakRef(key) : key
      this._registry.register(value, heldKey, ref)
    } else {
      this._entries.set(key, value)
    }
    return this
  }

  delete(key: Key): boolean {
    const prev = this._entries.get(key)
    const isDeleted = this._entries.delete(key)
    if (prev instanceof WeakRef) {
      this._registry.unregister(prev)
      // A collected value counts as absent, as in has(), whether or not its entry was still here
      return prev.deref() != null
    }
    return isDeleted
  }
}
