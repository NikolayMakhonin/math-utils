import { describe, it, expect } from 'vitest'
import { setOwnProperty } from './setOwnProperty'

describe('setOwnProperty', () => {
  it('base', () => {
    const obj: Record<string, unknown> = {}
    setOwnProperty(obj, 'a', 1)
    setOwnProperty(obj, 'b', undefined)
    setOwnProperty(obj, 'a', 2)
    expect(Object.keys(obj)).toEqual(['a', 'b'])
    expect(obj.a).toBe(2)
    expect(obj.b).toBeUndefined()
  })

  it('a setter of the prototype of obj runs, as with obj[key] = value', () => {
    const item = new ItemWithSetter()
    setOwnProperty(item, 'value', 1)
    expect(item.valuesSet).toEqual([1])
    expect(Object.keys(item)).toEqual(['valuesSet'])
  })

  it('changes no prototype, also with the keys __proto__, constructor, and prototype', () => {
    const obj: Record<string, unknown> = {}

    setOwnProperty(obj, '__proto__', { isAdmin: true })
    expect(Object.getPrototypeOf(obj)).toBe(Object.prototype)
    expect(Object.getOwnPropertyDescriptor(obj, '__proto__')).toEqual({
      value: { isAdmin: true },
      writable: true,
      enumerable: true,
      configurable: true,
    })
    expect(obj.isAdmin).toBeUndefined()
    expect(Object.keys(obj)).toEqual(['__proto__'])
    expect(JSON.stringify(obj)).toBe('{"__proto__":{"isAdmin":true}}')

    setOwnProperty(obj, '__proto__', null)
    expect(Object.getPrototypeOf(obj)).toBe(Object.prototype)
    expect(JSON.stringify(obj)).toBe('{"__proto__":null}')

    setOwnProperty(obj, 'constructor', { prototype: { isAdmin: true } })
    setOwnProperty(obj, 'prototype', { isAdmin: true })
    expect(Object.getPrototypeOf(obj)).toBe(Object.prototype)
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined()

    const objNullPrototype: Record<string, unknown> = { __proto__: null }
    setOwnProperty(objNullPrototype, '__proto__', { isAdmin: true })
    expect(Object.getPrototypeOf(objNullPrototype)).toBeNull()
    expect(objNullPrototype.isAdmin).toBeUndefined()
  })

  class ItemWithSetter {
    valuesSet: unknown[] = []

    get value(): unknown {
      return this.valuesSet.at(-1)
    }

    set value(value: unknown) {
      this.valuesSet.push(value)
    }
  }
})
