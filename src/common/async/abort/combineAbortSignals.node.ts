import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('combineAbortSignals', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./combineAbortSignals.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(1021)
  })
})
