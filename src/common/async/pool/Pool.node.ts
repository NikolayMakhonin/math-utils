import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('Pool', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./Pool.ts', import.meta.url),
        new URL('./checkPoolCount.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(1354)
  })
})
