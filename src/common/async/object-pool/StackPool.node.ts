import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('StackPool', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./StackPool.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(382)
  })
})
