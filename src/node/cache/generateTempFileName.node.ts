import { describe, expect, it } from 'vitest'
import { generateTempFileName } from './generateTempFileName'

describe('generateTempFileName', () => {
  it('base', () => {
    // Every file system allows these characters in a name
    expect(generateTempFileName()).toMatch(/^[\da-f-]+\.tmp$/u)
  })

  it('every call gives another name', () => {
    const names = Array.from({ length: 1000 }, () => generateTempFileName())
    expect(new Set(names).size).toBe(names.length)
  })
})
