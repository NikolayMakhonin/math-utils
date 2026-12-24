import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('floatAsInt', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./floatAsInt.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(640)
  })
})
