import { describe, it, expect } from 'vitest'
import { randomInt } from 'src/common/random/helpers'
import { Random } from 'src/common/random/Random'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'
import { sha256 } from './sha256'
import { sha256Node } from './-test/sha256Node'

describe('sha256', () => {
  function test(content: string | Uint8Array) {
    expect(sha256(content)).toBe(sha256Node(content))
  }

  it('gives the same hash as the module crypto of Node.js for arrays and texts of every length from 0 to 192', () => {
    const rnd = new Random(1)
    // 192 bytes are three blocks. The lengths go down, so that bytes which a longer input left in the shared memory
    // would show in the next hash
    for (let length = 192; length >= 0; length--) {
      for (let i = 0; i < 10; i++) {
        const bytes = Array.from({ length }, () => randomInt(rnd, 0, 256))
        test(new Uint8Array(bytes))
        test(Buffer.from(bytes))
        // Each number becomes a char here, and the chars from the code 128 on take 2 bytes in UTF-8
        test(String.fromCharCode(...bytes))
      }
    }
  })

  it('makes no copy of a large array of bytes, and only one array for the bytes of a long text', () => {
    function calcMemoryAdded(content: string | Uint8Array): number {
      const memoryBefore = process.memoryUsage().arrayBuffers
      sha256(content)
      return process.memoryUsage().arrayBuffers - memoryBefore
    }
    const size = 2 * 1024 * 1024
    expect(calcMemoryAdded(new Uint8Array(size))).toBeLessThan(size / 2)
    expect(calcMemoryAdded('a'.repeat(size))).toBeLessThan(size * 2)
  })

  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./sha256.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(2642)
  })
})
