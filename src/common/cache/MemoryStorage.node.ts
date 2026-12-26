import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('MemoryStorage', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./MemoryStorage.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(276)
  })
})
