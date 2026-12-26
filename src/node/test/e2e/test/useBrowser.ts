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
    const browser = await browserType.launch({
      ...options,
      env: {
        // In Windows, Firefox starts in its safe mode if the Shift key is pressed at that moment, for example because
        // someone types while the tests run. In macOS, the Option key does the same. Firefox then shows a question and
        // waits for the answer, which a headless browser never gets. Its pages work, but the close of every context
        // fails. With this variable, Firefox ignores the key. Other browsers do not read the variable
        MOZ_DISABLE_SAFE_MODE_KEY: '1',
        ...(options?.env ?? process.env),
      },
    })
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
