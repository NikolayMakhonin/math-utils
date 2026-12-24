import { describe, it, expect } from 'vitest'
import { urlGetParams } from './urlGet'

describe('urlGetParams', () => {
  it('reads the url of the page by default', () => {
    expect(urlGetParams().toString()).toBe(
      new URL(location.href).searchParams.toString(),
    )
  })

  it('reads a URL and params of another window', () => {
    const iframe = document.createElement('iframe')
    document.body.append(iframe)
    try {
      const iframeWindow = iframe.contentWindow as Window & typeof globalThis
      const url = new iframeWindow.URL('https://example.test/?a=1')
      expect(urlGetParams(url)).toBe(url.searchParams)
      expect(urlGetParams(url.searchParams)).toBe(url.searchParams)
    } finally {
      iframe.remove()
    }
  })
})
