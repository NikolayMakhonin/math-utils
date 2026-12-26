import type { Page, Request, Response } from 'playwright'
import type { Unsubscribe } from 'src/common/types/common'
import type { UrlWithError } from './types'

/**
 * Calls onError for every request of the page and its frames that fails after this call, also for requests to other
 * sites. The error is the status of the answer if it is 400 or above, such as 404. If no answer comes, the error is the
 * text of the browser, such as net::ERR_CONNECTION_REFUSED of Chromium. So a request that a test blocks by
 * route.abort() is an error too.
 * A request that the page itself cancels is no error, such as an image that still loads when the page is left
 */
export function subscribeHttpErrors({
  page,
  onError,
}: {
  page: Page
  onError: (error: UrlWithError) => void
}): Unsubscribe {
  function onResponse(response: Response) {
    const status = response.status()
    if (status >= STATUS_ERROR_MINIMUM) {
      onError({ url: new URL(response.url()), error: String(status) })
    }
  }

  function onRequestFailed(request: Request) {
    const error = String(request.failure()?.errorText)
    if (!ERROR_OF_CANCELLED_REQUEST.test(error)) {
      onError({ url: new URL(request.url()), error })
    }
  }

  page.on('response', onResponse)
  page.on('requestfailed', onRequestFailed)
  return () => {
    page.off('response', onResponse)
    page.off('requestfailed', onRequestFailed)
  }
}

const STATUS_ERROR_MINIMUM = 400
// The texts of Chromium, Firefox, and WebKit
const ERROR_OF_CANCELLED_REQUEST =
  /^net::ERR_ABORTED$|^NS_BINDING_ABORTED$|cancelled/u
