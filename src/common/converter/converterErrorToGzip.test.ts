import { describe, it, expect } from 'vitest'
import {
  decompressGzip,
  isGzipCompressed,
} from 'src/common/gzip/decompressGzip'
import { converterErrorToBuffer } from './converterErrorToBuffer'
import { createConverterErrorToGzip } from './converterErrorToGzip'

describe('createConverterErrorToGzip', () => {
  const ERROR = new Error('msg')
  const BYTES = converterErrorToBuffer.to(ERROR)

  it('with options, the bytes are those of converterErrorToBuffer in the form of gzip', async () => {
    const converter = createConverterErrorToGzip({ level: 6 })
    const bytes = await converter.to(ERROR)
    expect(isGzipCompressed(bytes)).toBe(true)
    expect(decompressGzip(bytes)).toEqual(BYTES)
    expect(await converter.from(bytes)).toHaveProperty('message', 'msg')
  })

  it('without options, the bytes are those of converterErrorToBuffer', async () => {
    const converter = createConverterErrorToGzip(null)
    const bytes = await converter.to(ERROR)
    expect(bytes).toEqual(BYTES)
    expect(await converter.from(bytes)).toHaveProperty('message', 'msg')
  })
})
