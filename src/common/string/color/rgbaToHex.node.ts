import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('rgbaToHex', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./rgbaToHex.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(1167)
  })
})
