import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('decompressGzip', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./decompressGzip.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(261)
  })
})
