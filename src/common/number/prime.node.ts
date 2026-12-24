import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('prime', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./prime.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(623)
  })
})
