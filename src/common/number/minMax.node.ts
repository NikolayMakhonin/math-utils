import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('minMax', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./minMax.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(562)
  })
})
