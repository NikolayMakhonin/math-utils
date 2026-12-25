import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('ClockDateReal', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./ClockDateReal.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(1331)
  })
})
