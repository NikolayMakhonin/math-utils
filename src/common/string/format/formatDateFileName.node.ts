import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('formatDateFileName', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./formatDateFileName.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(101)
  })
})
