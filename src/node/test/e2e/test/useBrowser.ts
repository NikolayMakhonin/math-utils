import type { Browser, BrowserType, LaunchOptions } from 'playwright'
import type { PromiseLikeOrValue } from 'src/common/types/common'
import { delayOnErrorCall, delayOnErrorWait } from './delayOnError'

/**
 * Gives a function that launches a browser, calls func with it, and closes it when func has ended. If func fails while a
 * delay on error is set, the browser stays open until the delay has passed, so that a person can look at its pages. The
 * error of func is thrown after the browser has closed
 * @see delayOnErrorCall
 */
export function useBrowser<T = void>({
  browserType,
  options,
}: {
  browserType: BrowserType
  options?: null | LaunchOptions
}) {
  return async function _useBrowser(
    func: (browser: Browser) => PromiseLikeOrValue<T>,
  ): Promise<T> {
    const browser = await browserType.launch(options ?? undefined)
    try {
      return await func(browser)
    } catch (error) {
      void delayOnErrorCall()
      throw error
    } finally {
      // The browser stays open until the delay on error has passed. The wait is not in the catch block, because the delay
      // also runs after an error of useBrowserContext that func has handled itself
      await delayOnErrorWait()
      await browser.close()
    }
  }
}
