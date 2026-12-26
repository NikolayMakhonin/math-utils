import type { Browser, BrowserContext, BrowserContextOptions } from 'playwright'
import { contextClose, contextCloseOnError, contextCreate } from './context'
import type { PromiseLikeOrValue } from 'src/common/types/common'

/**
 * Like useBrowser, but it creates a context of a browser that runs already, and closes only this context. If func fails
 * while a delay on error is set, the error of func is thrown at once, and the context closes after the delay
 * @see contextCreate
 * @see contextCloseOnError
 */
export function useBrowserContext<T = void>({
  browser,
  options,
}: {
  browser: Browser
  options?: null | BrowserContextOptions
}) {
  return async function _useBrowserContext(
    func: (context: BrowserContext) => PromiseLikeOrValue<T>,
  ): Promise<T> {
    const context = await contextCreate(browser, options)
    try {
      const result = await func(context)
      await contextClose(context)
      return result
    } catch (err) {
      await contextCloseOnError(context)
      throw err
    }
  }
}
