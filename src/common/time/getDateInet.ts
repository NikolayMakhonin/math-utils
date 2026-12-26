import { type TimeoutArgs, withTimeout } from 'src/common/async/timeout'

export type GetDateInetOptions = TimeoutArgs & {
  /**
   * The address of the request. The Date header of each response must hold the time at which this response was sent,
   * also when it comes from the cache of a CDN. In browsers, a server of another origin must expose this header to the
   * page by Access-Control-Expose-Headers.
   * Default: location.origin in pages and web workers, and https://google.com elsewhere, such as in Node.js
   */
  url?: null | string
  /** Default: HEAD */
  method?: null | 'HEAD' | 'GET'
}

/**
 * Asks a web server for the time. It sends a request and returns the time of the Date header of the response, in
 * milliseconds as Date.now() does. The clock of the device does not influence the result.
 * The server takes this time while it handles the request, and rounds it down to a whole second. So at the return, real
 * time is later than the result by up to 1 second plus the duration of the request.
 * Throws if the request fails, if the response has no valid Date header, if the timeout passes (a TimeoutError), or if
 * `abortSignal` aborts (the reason of the abort)
 */
export async function getDateInet(
  options?: null | GetDateInetOptions,
): Promise<number> {
  const url =
    options?.url ??
    (typeof location === 'undefined' ? 'https://google.com' : location.origin)
  const abortController = new AbortController()
  const response = await withTimeout(
    () =>
      fetch(url, {
        method: options?.method ?? 'HEAD',
        // Without it, the browser can give an earlier response from its cache, whose Date header holds an old time
        cache: 'no-store',
        signal: abortController.signal,
      }),
    options,
  ).finally(() => {
    // Without this abort, the request would go on after a timeout or an abort of `abortSignal`, because withTimeout
    // only stops waiting for it. With the method GET, the body would go on loading too, although nobody reads it
    abortController.abort()
  })
  const dateHeader = response.headers.get('date')
  const dateInet = Date.parse(dateHeader ?? '')
  if (Number.isNaN(dateInet)) {
    throw new Error(
      `[getDateInet] the response from url (${url}) has no valid Date header (${dateHeader}); status: ${response.status}`,
    )
  }
  return dateInet
}
