import { describe, it, expect } from 'vitest'
import { sha256, sha256Buffer } from './sha256'
import { toHex } from './toHex'

// Reference SHA-256 hashes published by NIST
const HASH_EMPTY =
  'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
const HASH_ABC =
  'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
const HASH_TWO_BLOCKS =
  '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1'
// The hash of one million times the letter a
const HASH_MILLION =
  'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0'

describe('sha256', () => {
  function test(content: string, expected: string) {
    expect(sha256(content)).toBe(expected)
    expect(sha256(new TextEncoder().encode(content))).toBe(expected)
  }

  it('base', () => {
    expect(sha256(null)).toBeNull()
    expect(sha256(undefined)).toBeNull()
    test('', HASH_EMPTY)
    test('abc', HASH_ABC)
    test(
      'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
      HASH_TWO_BLOCKS,
    )
    test('a'.repeat(1_000_000), HASH_MILLION)
  })

  it('sha256Buffer gives the 32 bytes of the hash in a new array, which a later call does not change', () => {
    expect(sha256Buffer(null)).toBeNull()
    expect(sha256Buffer(undefined)).toBeNull()
    const hash = sha256Buffer('abc')
    sha256Buffer('')
    expect(hash).toHaveLength(32)
    expect(toHex(hash)).toBe(HASH_ABC)
  })

  it('hashes a text as its bytes in UTF-8, also above 21845 chars, where the text gets a buffer of its own', () => {
    // The buffer that all calls share has 65536 bytes. A char takes up to 3 of them, so a longer text might not fit
    const lengthMaximum = 21845
    // In UTF-8, these symbols take 1, 2, 3, and 4 bytes. The last one consists of two chars, so a text of an odd length
    // ends with half of it
    for (const symbol of ['a', 'я', '€', '😀']) {
      for (const length of [lengthMaximum, lengthMaximum + 1, 100_000]) {
        const text = symbol.repeat(length).substring(0, length)
        expect(sha256(text)).toBe(sha256(new TextEncoder().encode(text)))
      }
    }
  })

  it('hashes exactly the bytes that a view of any type shows: byteLength bytes from byteOffset on', () => {
    const bytes = Uint8Array.from({ length: 200 }, (_, i) => i)
    const expected = sha256(bytes.slice(4, 104))
    expect(sha256(bytes.subarray(4, 104))).toBe(expected)
    expect(sha256(new DataView(bytes.buffer, 4, 100))).toBe(expected)
    expect(sha256(new Uint16Array(bytes.buffer, 4, 50))).toBe(expected)
  })

  it('errors', () => {
    for (const content of [123, new ArrayBuffer(8), [1, 2, 3], {}]) {
      expect(() => {
        // @ts-expect-error -- The type of the parameter refuses these values, while code without types can pass them
        sha256(content)
      }).toThrow(
        new Error(`[sha256Buffer] Unsupported content type: ${typeof content}`),
      )
    }
  })
})
