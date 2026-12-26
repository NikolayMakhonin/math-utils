import { describe, it, expect } from 'vitest'
import { setArrayConverter } from './setArrayConverter'

describe('setArrayConverter', () => {
  it('base', () => {
    expect(setArrayConverter.to(new Set())).toEqual([])
    expect(setArrayConverter.to(new Set(['b', 'a']))).toEqual(['b', 'a'])

    expect(setArrayConverter.from([])).toEqual(new Set())
    const set = setArrayConverter.from(['b', 'a', 'b'])
    expect(set).toBeInstanceOf(Set)
    expect(Array.from(set)).toEqual(['b', 'a'])
  })
})
