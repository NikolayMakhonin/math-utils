import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('CacheStats', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./CacheStats.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(882)
  })
})
