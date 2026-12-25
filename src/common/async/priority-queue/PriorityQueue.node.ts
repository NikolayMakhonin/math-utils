import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('PriorityQueue', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./PriorityQueue.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(1222)
  })
})
