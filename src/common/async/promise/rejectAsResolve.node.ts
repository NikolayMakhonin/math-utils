import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('rejectAsResolve', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./rejectAsResolve.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(188)
  })
})
