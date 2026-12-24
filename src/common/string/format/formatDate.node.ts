import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('formatDate', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./formatDate.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(496)
  })
})
