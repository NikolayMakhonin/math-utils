import { describe, expect, it, vi } from 'vitest'
import { compressGzip, type CompressLevel } from './compressGzip'
import { decompressGzip } from './decompressGzip'
import { Random } from 'src/common/random/Random'
import { randomInt } from 'src/common/random/helpers'

function test(data: Uint8Array, level: CompressLevel) {
  expect(decompressGzip(compressGzip(data, { level }))).toEqual(data)
}

function randomUint8Array(rnd: Random, size: number): Uint8Array {
  const arr = new Uint8Array(size)
  for (let i = 0; i < size; i++) {
    arr[i] = randomInt(rnd, 0, 256)
  }
  return arr
}

describe('compressGzip', () => {
  it('base', () => {
    const rnd = new Random(0)
    for (let i = 0; i < 10; i++) {
      const data = randomUint8Array(rnd, i)
      for (let level = 0; level <= 9; level++) {
        test(data, level as CompressLevel)
      }
    }
  })

  it('data of 100000 bytes comes back the same from decompressGzip, at every level', () => {
    // The data is longer than two limits of gzip. A block of level 0 holds at most 65535 bytes, and a compressed block
    // can repeat bytes that lie at most 32768 bytes before them. A text of a few repeated words compresses like a real
    // one
    const rnd = new Random(1)
    const words = ['gzip', 'data', 'level', 'block', 'window']
    let text = ''
    while (text.length < 100000) {
      text += `${words[randomInt(rnd, 0, words.length)]} `
    }
    const data = new TextEncoder().encode(text)
    for (let level = 0; level <= 9; level++) {
      const compressed = compressGzip(data, { level: level as CompressLevel })
      // Compares texts and not arrays, because toEqual compares the numbers of two arrays one by one. For the ten
      // levels, that took 5.4 s, while the comparison of the texts takes 0.13 s
      expect(new TextDecoder().decode(decompressGzip(compressed))).toBe(text)
    }
  })

  it('equal data compresses to equal bytes at different system times', () => {
    vi.useFakeTimers()
    try {
      const data = new Uint8Array([1, 2, 3])
      vi.setSystemTime(1000000000000)
      const compressed1 = compressGzip(data, { level: 6 })
      vi.setSystemTime(2000000000000)
      const compressed2 = compressGzip(data, { level: 6 })
      expect(compressed2).toEqual(compressed1)
    } finally {
      vi.useRealTimers()
    }
  })
})
