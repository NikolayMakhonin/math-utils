import { describe, it, expect } from 'vitest'
import { converterJson } from './converterJson'

describe('converterJson', () => {
  it('base', () => {
    expect(converterJson.to(null)).toBe('null')
    expect(converterJson.to(undefined)).toBe('null')
    expect(converterJson.to(0)).toBe('0')
    expect(converterJson.to({ a: [1, null] })).toBe(
      '{\n  "a": [\n    1,\n    null\n  ]\n}',
    )

    expect(converterJson.from('null')).toBeNull()
    expect(converterJson.from('{"a": [1, null]}')).toEqual({ a: [1, null] })
  })

  it('errors', () => {
    expect(() => {
      converterJson.from('{')
    }).toThrow(SyntaxError)
  })
})
