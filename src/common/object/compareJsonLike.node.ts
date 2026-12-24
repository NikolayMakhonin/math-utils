import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('compareJsonLike', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./compareJsonLike.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(1081)
  })
})
