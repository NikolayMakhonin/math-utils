import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('converterJsonBuffer', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./converterJsonBuffer.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(165)
  })
})
