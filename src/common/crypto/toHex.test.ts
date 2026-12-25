import { describe, it, expect } from 'vitest'
import { toHex } from './toHex'

describe('toHex', () => {
  function test(bytes: number[], expected: string) {
    const array = new Uint8Array(bytes)
    expect(toHex(array)).toBe(expected)
    // Hides the method toHex of the array, because some platforms do not have it
    Object.defineProperty(array, 'toHex', { value: undefined })
    expect(toHex(array)).toBe(expected)
  }

  it('base', () => {
    test([], '')
    test([0, 9, 10, 15, 16, 255], '00090a0f10ff')
  })

  it('gives each byte value as two lowercase hex digits', () => {
    for (let byte = 0; byte < 256; byte++) {
      const hex = toHex(new Uint8Array([byte]))
      expect(hex).toMatch(/^[\da-f]{2}$/u)
      expect(Number.parseInt(hex, 16)).toBe(byte)
      // On a platform with the method toHex, hex comes from that method. This line checks that the function gives the
      // same text without the method
      test([byte], hex)
    }
  })

  it('uses the method toHex of the Uint8Array if it has one', () => {
    const bytes = new Uint8Array([1])
    bytes.toHex = () => 'platform'
    expect(toHex(bytes)).toBe('platform')
  })

  it('reads exactly the bytes of a view of any type: byteLength bytes from byteOffset on', () => {
    const { buffer } = new Uint8Array([0xde, 0xad, 0xbe, 0xef])
    expect(toHex(new Uint8Array(buffer, 1, 2))).toBe('adbe')
    expect(toHex(new Uint16Array(buffer, 2, 1))).toBe('beef')
    expect(toHex(new DataView(buffer, 1, 3))).toBe('adbeef')
  })
})
