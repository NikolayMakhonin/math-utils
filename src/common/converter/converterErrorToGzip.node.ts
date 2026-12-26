import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('createConverterErrorToGzip', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./converterErrorToGzip.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(222)
  })
})
