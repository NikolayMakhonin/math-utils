import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('PoolWrapper', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./PoolWrapper.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(481)
  })
})
