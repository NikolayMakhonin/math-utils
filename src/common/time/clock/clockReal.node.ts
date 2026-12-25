import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('clockReal', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./clockReal.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(113)
  })
})
