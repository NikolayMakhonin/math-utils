import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('poolRunWait', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./poolRunWait.ts', import.meta.url),
        new URL('./poolRunBase.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(690)
  })
})
