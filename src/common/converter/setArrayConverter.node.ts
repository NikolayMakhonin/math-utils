import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('setArrayConverter', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./setArrayConverter.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(78)
  })
})
