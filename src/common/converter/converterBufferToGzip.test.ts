import { describe, it, expect } from 'vitest'
import { isGzipCompressed } from 'src/common/gzip/decompressGzip'
import { createConverterBufferToGzip } from './converterBufferToGzip'

describe('createConverterBufferToGzip', () => {
  const BYTES = new TextEncoder().encode('text '.repeat(100))

  it('compresses with the options, and decompresses', async () => {
    const converter = createConverterBufferToGzip({ level: 6 })
    const bytes = await converter.to(BYTES)
    expect(isGzipCompressed(bytes)).toBe(true)
    expect(bytes.length).toBeLessThan(BYTES.length)
    expect(await converter.from(bytes)).toEqual(BYTES)

    // Level 0 stores the bytes without compression, so the header of gzip makes them more
    const stored = await createConverterBufferToGzip({ level: 0 }).to(BYTES)
    expect(stored.length).toBeGreaterThan(BYTES.length)
  })

  it('without options, both functions give the bytes that they get', () => {
    for (const options of [null, undefined]) {
      const converter = createConverterBufferToGzip(options)
      expect(converter.to(BYTES)).toBe(BYTES)
      expect(converter.from(BYTES)).toBe(BYTES)
    }
  })
})
