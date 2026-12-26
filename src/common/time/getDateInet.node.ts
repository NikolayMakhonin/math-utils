import { describe, it, expect, vi, afterEach } from 'vitest'
import { TimeoutError } from 'src/common/async/timeout/TimeoutError'
import { getDateInet } from './getDateInet'

const DATE_HEADER = 'Wed, 01 Jan 2020 00:00:00 GMT'
const DATE_TIME = Date.UTC(2020, 0, 1)

function stubFetch(date: string | null) {
  const fetchStub = vi.fn<typeof fetch>(
    async () => new Response(null, { headers: date == null ? {} : { date } }),
  )
  vi.stubGlobal('fetch', fetchStub)
  return fetchStub
}

describe('getDateInet', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns the time from the date header', async () => {
    stubFetch(DATE_HEADER)
    expect(await getDateInet({ url: 'https://example.test/' })).toBe(DATE_TIME)
  })

  it('sends a HEAD request with cache: no-store', async () => {
    const fetchStub = stubFetch(DATE_HEADER)
    await getDateInet({ url: 'https://example.test/' })
    const [url, init] = fetchStub.mock.calls[0]
    expect(url).toBe('https://example.test/')
    expect(init?.method).toBe('HEAD')
    expect(init?.cache).toBe('no-store')
  })

  it('sends a GET request with options.method GET', async () => {
    const fetchStub = stubFetch(DATE_HEADER)
    await getDateInet({ url: 'https://example.test/', method: 'GET' })
    expect(fetchStub.mock.calls[0][1]?.method).toBe('GET')
  })

  it('default url is https://google.com without location', async () => {
    const fetchStub = stubFetch(DATE_HEADER)
    await getDateInet()
    expect(fetchStub.mock.calls[0][0]).toBe('https://google.com')
  })

  it('timeout aborts the request', async () => {
    vi.stubGlobal(
      'fetch',
      (url: string, init: RequestInit) =>
        new Promise((resolve, reject) => {
          init.signal!.addEventListener('abort', () => {
            reject(init.signal!.reason)
          })
        }),
    )
    await expect(
      getDateInet({ url: 'https://example.test/', timeout: 1 }),
    ).rejects.toThrow(TimeoutError)
  })

  it('errors', async () => {
    stubFetch(null)
    await expect(getDateInet({ url: 'https://example.test/' })).rejects.toThrow(
      /No date header/,
    )

    stubFetch('garbage')
    await expect(getDateInet({ url: 'https://example.test/' })).rejects.toThrow(
      /Invalid date header \(garbage\)/,
    )
  })
})
