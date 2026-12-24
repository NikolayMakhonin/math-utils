import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('ClockTimeReal', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./ClockTimeReal.ts', import.meta.url),
        new URL('./contracts.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(423)
  })
})
