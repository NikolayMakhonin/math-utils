import { createServer, type ServerResponse } from 'http'
import type { AddressInfo } from 'net'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { ManualPromise } from 'src/common/async/promise/ManualPromise'
import { TimeoutError } from 'src/common/async/timeout/TimeoutError'
import { withTimeout } from 'src/common/async/timeout/withTimeout'
import { AbortSignalMock } from 'src/common/test/AbortSignalMock'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'
import { ClockMock } from './clock'
import { getDateInet } from './getDateInet'

const DATE_HEADER = 'Wed, 01 Jan 2020 00:00:00 GMT'
const DATE_TIME = Date.UTC(2020, 0, 1)

function stubFetch(date: string | null) {
  const fetchStub = vi.fn<typeof fetch>(() =>
    Promise.resolve(
      new Response(null, { headers: date == null ? {} : { date } }),
    ),
  )
  vi.stubGlobal('fetch', fetchStub)
  return fetchStub
}

// Starts a server that handles the request of the call by handleRequest, and checks that the connection of the request
// closes after the call
async function testRequestEnds(
  handleRequest: (response: ServerResponse) => void,
  call: (url: string) => Promise<void>,
) {
  const connectionEnd = new ManualPromise<void>()
  const server = createServer((_, response) => {
    response.on('close', () => {
      connectionEnd.resolve()
    })
    handleRequest(response)
  })
  await new Promise<void>(resolve => {
    server.listen(0, '127.0.0.1', resolve)
  })
  try {
    const { port } = server.address() as AddressInfo
    await call(`http://127.0.0.1:${port}/`)
    await withTimeout(() => connectionEnd.promise, { timeout: 5000 })
  } finally {
    server.closeAllConnections()
    server.close()
  }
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

  it('leaves no subscription on options.abortSignal, without and with a timeout', async () => {
    stubFetch(DATE_HEADER)
    const url = 'https://example.test/'
    const abortSignal = new AbortSignalMock()
    await getDateInet({ url, abortSignal })
    expect(abortSignal.subscriptionCount).toBe(0)
    await getDateInet({ url, abortSignal, timeout: 1000 })
    expect(abortSignal.subscriptionCount).toBe(0)
  })

  it('the request ends together with the call', async () => {
    // The body of this answer never ends, and the call does not read it
    await testRequestEnds(
      response => response.write('body'),
      async url => {
        await getDateInet({ url, method: 'GET' })
      },
    )

    // The server never answers, and the timeout passes during the request
    const clock = new ClockMock()
    await testRequestEnds(
      () => clock.time.addValue(1),
      async url => {
        await expect(getDateInet({ url, timeout: 1, clock })).rejects.toThrow(
          TimeoutError,
        )
      },
    )

    // The server never answers, and the signal aborts during the request
    const abortController = new AbortControllerFast()
    await testRequestEnds(
      () => abortController.abort('reason'),
      async url => {
        await expect(
          getDateInet({ url, abortSignal: abortController.signal }),
        ).rejects.toBe('reason')
      },
    )
  })

  it('errors', async () => {
    // An empty address is not a missing one, so the request does not go to the default address
    await expect(getDateInet({ url: '' })).rejects.toThrow(TypeError)

    stubFetch(null)
    await expect(getDateInet({ url: 'https://example.test/' })).rejects.toThrow(
      'has no valid Date header (null)',
    )

    stubFetch('garbage')
    await expect(getDateInet({ url: 'https://example.test/' })).rejects.toThrow(
      'has no valid Date header (garbage)',
    )
  })

  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./getDateInet.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(466)
  })
})
