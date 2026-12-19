import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('toHex', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./toHex.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(425)
  })
})
