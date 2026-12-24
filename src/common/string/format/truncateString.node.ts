import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('truncateString', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./truncateString.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(611)
  })
})
