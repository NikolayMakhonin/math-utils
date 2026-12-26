import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('poolRunThrow', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./poolRunThrow.ts', import.meta.url),
        new URL('./PoolHoldError.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(431)
  })
})
