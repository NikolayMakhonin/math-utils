import { describe, expect, it } from 'vitest'
import { getHashKey } from './getHashKey'

describe('getHashKey', () => {
  // The expected hashes come from the module crypto of Node.js. With other hashes, a cache on disk would not find the
  // files that it wrote before
  const HASH_NULL =
    '74234e98afe7498fb5daf1f36ac2d78acc339464f950703b8c019892f982b90b'
  // The hash of the text {"a":"x","b":1}
  const HASH_OBJECT =
    'cdab067e9f3beb32d1252cfd63e492592fecbf591b0d08cadb24bb17f3864246'

  it('base', () => {
    expect(getHashKey(null)).toBe(HASH_NULL)
    expect(getHashKey()).toBe(HASH_NULL)
    expect(getHashKey({ a: 'x', b: 1 })).toBe(HASH_OBJECT)
    expect(getHashKey({ b: 1, c: null, a: 'x' })).toBe(HASH_OBJECT)
  })

  it('errors', () => {
    expect(() => getHashKey(new Date(1))).toThrow(
      'an object of class Date is not a JSON value',
    )
  })
})
