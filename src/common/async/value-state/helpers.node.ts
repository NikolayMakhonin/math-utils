import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('value-state', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./ValueState.ts', import.meta.url),
        new URL('./helpers.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(1500)
  })
})
