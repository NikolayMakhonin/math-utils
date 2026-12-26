import { describe, expect, expectTypeOf, it } from 'vitest'
import { MemoryStorage } from './MemoryStorage'

describe('MemoryStorage', () => {
  function test(
    storage: MemoryStorage<string, unknown>,
    entries: [key: string, value: unknown][],
  ) {
    expect(storage.getKeys()).toEqual(entries.map(o => o[0]))
    expect(storage.getEntries()).toEqual(new Map(entries))
    entries.forEach(([key, value]) => {
      expect(storage.get(key)).toBe(value)
    })
    expect(storage.get('absent')).toBeUndefined()
  }

  it('base', () => {
    const storage = new MemoryStorage<string, unknown>()
    test(storage, [])
    storage.delete('a')
    storage.clear()
    test(storage, [])

    const value = {}
    storage.set('a', value)
    storage.set('b', null)
    storage.set('c', undefined)
    test(storage, [
      ['a', value],
      ['b', null],
      ['c', undefined],
    ])

    storage.set('a', 1)
    storage.delete('b')
    test(storage, [
      ['a', 1],
      ['c', undefined],
    ])

    storage.clear()
    test(storage, [])
  })

  it('getKeys and getEntries give copies', () => {
    const storage = new MemoryStorage<string, number>()
    storage.set('a', 1)
    const keys = storage.getKeys()
    const entries = storage.getEntries()

    storage.set('b', 2)
    expect(keys).toEqual(['a'])
    expect(entries).toEqual(new Map([['a', 1]]))

    keys.push('c')
    entries.set('c', 3)
    test(storage, [
      ['a', 1],
      ['b', 2],
    ])
  })

  it('get has the type of the values, without a promise', () => {
    const storage = new MemoryStorage<string, number | string>()
    storage.set('a', 1)
    const value = storage.get('a')
    expectTypeOf(value).toEqualTypeOf<number | string | undefined>()
    expect(value).toBe(1)
  })
})
