import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('alertReplace', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./alertReplace.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(140)
  })
})
