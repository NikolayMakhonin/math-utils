import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('converter helpers', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./helpers.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(976)
  })
})
