import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('mapObjectConverter', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./mapObjectConverter.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(235)
  })
})
