import type { Page } from 'playwright'
import {
  AbortControllerFast,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'
import { combineAbortSignals } from 'src/common/async/abort/combineAbortSignals'
import { subscribeHttpErrors } from '../check/subscribeHttpErrors'
import { subscribeJsErrors } from '../check/subscribeJsErrors'
import type { UrlWithError } from '../check/types'
import { getErrorPrefix } from './getErrorPrefix'

export type RegExpRule = { value: boolean; pattern: RegExp }

/** Tells which errors of a page initPage reports. Without a filter, it reports all of them */
export type Filters = {
  js?: null | {
    /** Gives true for an error to report. Its url is that of the page */
    filter?: null | ((error: UrlWithError) => boolean)
  }
  /**
   * Failed requests. One is reported only if it passes both filters. If an element such as an image has sent the
   * request, the element gives an error of its own, and js.filter decides about that one
   */
  http?: null | {
    /**
     * A request passes if the last rule whose pattern matches its url has the value true. If no rule matches, the
     * request does not pass
     */
    urlFilters?: null | RegExpRule[]
    /**
     * Gives true for a request that passes. Its error is the status of the answer, such as 404, or the text of the
     * browser if no answer came
     */
    errorFilter?: null | ((error: UrlWithError) => boolean)
  }
}

export type InitPageArgs = {
  page: Page
  /** The file of the code of the page. The logs name it, so that an IDE can open it */
  pageFilePath?: null | string
  abortSignal?: null | IAbortSignalFast
  filters?: null | Filters
}

export type InitPageResult = {
  /**
   * Aborts when subscribeJsErrors finds an error in the page, with this error as the reason. It also aborts when the
   * abortSignal of InitPageArgs aborts
   */
  abortSignal: IAbortSignalFast
  /**
   * Rejects if the page has had an error since the call of initPage, or if abortSignal is aborted. The error lists the
   * failed requests. If there are none, it is the reason of abortSignal
   */
  checkErrors: () => Promise<void>
}

/**
 * Watches the page for errors from now on: for failed requests, and for the errors that subscribeJsErrors finds.
 * It logs each error at once, because a test that fails for another reason does not get to checkErrors.
 * Call it before the page opens, because it does not see the errors before the call
 */
export async function initPage(args: InitPageArgs): Promise<InitPageResult> {
  const { page, pageFilePath, filters } = args
  const abortController = new AbortControllerFast()
  const abortSignal = combineAbortSignals(
    abortController.signal,
    args.abortSignal,
  )
  const httpErrors: string[] = []
  subscribeHttpErrors({
    page,
    onError: error => {
      if (isHttpErrorReported(error, filters?.http)) {
        const text = `${error.error} ${error.url.href}`
        console.error(
          `[test][initPage] ${getErrorPrefix({ page, pageFilePath })}${text}`,
        )
        httpErrors.push(text)
      }
    },
  })
  await subscribeJsErrors({
    page,
    filter: filters?.js?.filter,
    onError: error => {
      console.error(
        `[test][initPage] ${getErrorPrefix({ page, pageFilePath })}`,
        error,
      )
      abortController.abort(error)
    },
  })

  return {
    abortSignal,
    checkErrors: async () => {
      // The page runs this function after the work that it has begun, so the errors of that work come first. For
      // example, page.goto in Firefox can resolve before an error of a load listener comes.
      // Unlike page.evaluate, this call does not fail if the page goes to another url meanwhile
      if (!page.isClosed()) {
        await page.waitForFunction(() => true)
      }
      if (httpErrors.length > 0) {
        throw new Error(
          `[test][initPage] requests of the page failed:\n${httpErrors.join('\n')}`,
        )
      }
      abortSignal.throwIfAborted()
    },
  }
}

function isHttpErrorReported(
  error: UrlWithError,
  filters: Filters['http'],
): boolean {
  if (filters?.urlFilters) {
    // The method test would keep the position of its last match in a pattern with the flag g, and search does not
    const rule = filters.urlFilters.findLast(
      o => error.url.href.search(o.pattern) >= 0,
    )
    if (!rule?.value) {
      return false
    }
  }
  return !filters?.errorFilter || filters.errorFilter(error)
}
