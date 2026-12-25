import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('getJsonKey', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./getJsonKey.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(142)
  })
})
