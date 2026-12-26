import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('createConverterJsonGzip', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./converterJsonGzip.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(216)
  })
})
