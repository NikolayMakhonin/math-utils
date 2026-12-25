import { describe, expect, it, vi } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'
import { collectGarbage } from './-test/collectGarbage'
import { WeakOrMap } from './WeakOrMap'
import { WeakOrMapFull } from './WeakOrMapFull'

describe('WeakOrMapFull', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./WeakOrMapFull.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(811)
  })

  // Sets a value created here, so that no variable of a test keeps the garbage collector from collecting it
  function setNewValue(map: WeakOrMapFull<unknown, object>, key: unknown) {
    map.set(key, {})
  }

  // Sets a key and a value created here, as setNewValue does, and returns a WeakRef to the key
  function setNewKeyAndValue(
    map: WeakOrMapFull<unknown, object>,
  ): WeakRef<object> {
    const key = {}
    map.set(key, {})
    return new WeakRef(key)
  }

  // FinalizationRegistry calls back in a later task than the collection. So a test waits for 10 turns of the event
  // loop. If the callback does not come within them, the test fails at once, and does not wait for its timeout
  async function waitRegistryCallbacks() {
    for (let i = 0; i < 10; i++) {
      await new Promise<void>(resolve => {
        setImmediate(resolve)
      })
    }
  }

  it('for a collected value, the method get gives undefined, and the methods has and delete give false', async () => {
    const keys = [{}, 'key']
    for (let i = 0; i < keys.length; i++) {
      const map = new WeakOrMapFull<unknown, object>()
      setNewValue(map, keys[i])
      await collectGarbage()
      expect(map.get(keys[i])).toBeUndefined()
      expect(map.has(keys[i])).toBe(false)
      expect(map.delete(keys[i])).toBe(false)
    }
  })

  it('deletes the entry of a collected value', async () => {
    // The map keeps its entries in a WeakOrMap, so the deletes of WeakOrMap show when the map drops an entry
    const deleteSpy = vi.spyOn(WeakOrMap.prototype, 'delete')
    try {
      const keys = [{}, 'key']
      for (let i = 0; i < keys.length; i++) {
        const map = new WeakOrMapFull<unknown, object>()
        setNewValue(map, keys[i])
        await collectGarbage()
        await waitRegistryCallbacks()
        expect(deleteSpy).toHaveBeenCalledTimes(i + 1)
        expect(deleteSpy).toHaveBeenLastCalledWith(keys[i])
      }
    } finally {
      deleteSpy.mockRestore()
    }
  })

  it('a new value of a key stays when the old value is collected, also if delete was called between them', async () => {
    const keys = [{}, 'key']
    const isDeletedBeforeSetList = [false, true]
    for (let i = 0; i < keys.length; i++) {
      for (let j = 0; j < isDeletedBeforeSetList.length; j++) {
        const map = new WeakOrMapFull<unknown, object>()
        const value = {}
        setNewValue(map, keys[i])
        if (isDeletedBeforeSetList[j]) {
          map.delete(keys[i])
        }
        map.set(keys[i], value)
        await collectGarbage()
        await waitRegistryCallbacks()
        expect(map.get(keys[i])).toBe(value)
      }
    }
  })

  it('lets the garbage collector collect an object key', async () => {
    const map = new WeakOrMapFull<unknown, object>()
    const keyRef = setNewKeyAndValue(map)
    await collectGarbage()
    expect(keyRef.deref()).toBeUndefined()
  })

  it('keeps the entry whose key is `undefined` when an object key and its value are collected', async () => {
    const map = new WeakOrMapFull<unknown, object>()
    const value = {}
    map.set(undefined, value)
    setNewKeyAndValue(map)
    await collectGarbage()
    await waitRegistryCallbacks()
    expect(map.get(undefined)).toBe(value)
  })
})
