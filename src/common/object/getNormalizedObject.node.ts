import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('getNormalizedObject', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./getNormalizedObject.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(537)
  })
})
