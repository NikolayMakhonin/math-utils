import { describe, it, expect, vi, afterEach } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'
import { urlGetParams } from './urlGet'

describe('urlGet', () => {
  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./urlGet.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(1614)
  })
})

describe('urlGetParams', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns empty params without location', () => {
    expect(urlGetParams().toString()).toBe('')
  })

  it('reads location in a web worker, which has no window', () => {
    vi.stubGlobal('location', new URL('https://example.test/worker.js?a=1'))
    expect(urlGetParams().get('a')).toBe('1')
  })
})
