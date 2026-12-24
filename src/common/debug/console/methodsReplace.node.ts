import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('methodsReplace', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./methodsReplace.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(323)
  })
})
