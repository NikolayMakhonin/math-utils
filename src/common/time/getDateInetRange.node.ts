import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('getDateInetRange', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./getDateInetRange.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(468)
  })
})
