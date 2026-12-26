import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('promiseToAbortSignal', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./promiseToAbortSignal.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(232)
  })
})
