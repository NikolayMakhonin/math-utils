import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('getHashKey', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./getHashKey.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(111)
  })
})
