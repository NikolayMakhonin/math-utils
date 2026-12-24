import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('deepEqualJsonLikeMap', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./deepEqualJsonLikeMap.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(361)
  })
})
