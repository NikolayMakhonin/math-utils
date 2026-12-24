import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('Random', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./Random.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(688)
  })
})
