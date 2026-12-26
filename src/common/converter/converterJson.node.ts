import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('converterJson', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./converterJson.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(98)
  })
})
