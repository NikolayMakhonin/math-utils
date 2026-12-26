import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('useAbortController', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./useAbortController.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(248)
  })
})
