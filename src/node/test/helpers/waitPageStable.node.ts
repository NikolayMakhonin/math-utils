import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('waitPageStable', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./waitPageStable.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(1137)
  })
})
