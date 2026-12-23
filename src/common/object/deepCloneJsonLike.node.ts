import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('deepCloneJsonLike', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./deepCloneJsonLike.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(391)
  })
})
