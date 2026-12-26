import { describe, it, expect } from 'vitest'
import {
  decompressGzip,
  isGzipCompressed,
} from 'src/common/gzip/decompressGzip'
import { createConverterJsonGzip } from './converterJsonGzip'

describe('createConverterJsonGzip', () => {
  const VALUE = { text: 'ä'.repeat(100), list: [1, null] }
  const JSON_TEXT = JSON.stringify(VALUE, null, 2)

  it('with options, the bytes are the JSON in the form of gzip', async () => {
    const converter = createConverterJsonGzip({ level: 6 })
    const bytes = await converter.to(VALUE)
    expect(isGzipCompressed(bytes)).toBe(true)
    expect(new TextDecoder().decode(decompressGzip(bytes))).toBe(JSON_TEXT)
    expect(await converter.from(bytes)).toEqual(VALUE)
  })

  it('without options, the bytes are the JSON itself', async () => {
    const converter = createConverterJsonGzip(null)
    const bytes = await converter.to(VALUE)
    expect(new TextDecoder().decode(bytes)).toBe(JSON_TEXT)
    expect(await converter.from(bytes)).toEqual(VALUE)
  })
})
