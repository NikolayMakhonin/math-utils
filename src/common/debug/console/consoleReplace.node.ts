import { describe, expect, it } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'

describe('consoleReplace', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./consoleReplace.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(716)
  })
})
