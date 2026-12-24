import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('deepEqualJsonLike', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./deepEqualJsonLike.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(680)
  })
})
