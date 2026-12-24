import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('Priority', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./Priority.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(623)
  })
})
