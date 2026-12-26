import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('converterErrorToBuffer', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./converterErrorToBuffer.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(307)
  })
})
