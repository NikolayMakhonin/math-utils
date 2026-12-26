import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('delay', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./delay.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(545)
  })
})
