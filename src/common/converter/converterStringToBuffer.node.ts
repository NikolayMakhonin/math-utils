import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('converterStringToBuffer', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./converterStringToBuffer.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(174)
  })
})
