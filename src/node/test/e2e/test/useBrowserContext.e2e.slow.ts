import { afterEach, describe, expect, it, vi } from 'vitest'
import { chromium } from 'playwright'
import { useBrowser } from './useBrowser'
import { useBrowserContext } from './useBrowserContext'

describe('useBrowserContext', { timeout: 30 * 1000 }, () => {
  const error = new Error('func')
  const errorClose = new Error('close')

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('base', async () => {
    await useBrowser({ browserType: chromium })(async browser => {
      const userAgent = await useBrowserContext<string>({
        browser,
        options: { userAgent: 'test' },
      })(async context => {
        expect(browser.contexts()).toHaveLength(1)
        const page = await context.newPage()
        return page.evaluate(() => navigator.userAgent)
      })
      expect(userAgent).toBe('test')
      expect(browser.contexts()).toHaveLength(0)
    })
  })

  it('throws the error of func when the browser closes at the same time', async () => {
    const consoleError = vi.spyOn(console, 'error')
    await useBrowser({ browserType: chromium })(async browser => {
      let browserClosed!: Promise<void>
      await expect(
        useBrowserContext({ browser })(() => {
          browserClosed = browser.close()
          throw error
        }),
      ).rejects.toBe(error)
      await browserClosed
    })
    expect(consoleError).toHaveBeenCalledTimes(0)
  })

  it('throws the error of func when the context does not close, and logs the error of the close', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    await useBrowser({ browserType: chromium })(async browser => {
      // A context of Android or Electron has no browser
      for (const contextBrowser of [browser, null]) {
        await expect(
          useBrowserContext({ browser })(context => {
            vi.spyOn(context, 'browser').mockReturnValue(contextBrowser)
            vi.spyOn(context, 'close').mockRejectedValueOnce(errorClose)
            throw error
          }),
        ).rejects.toBe(error)
        expect(consoleError.mock.calls).toEqual([
          ['[test][contextCloseOnError] the context did not close', errorClose],
        ])
        consoleError.mockClear()
      }
    })
  })

  it('logs nothing when Chromium has closed the context already, while it closes itself', async () => {
    const consoleError = vi.spyOn(console, 'error')
    await useBrowser({ browserType: chromium })(async browser => {
      await expect(
        useBrowserContext({ browser })(context => {
          vi.spyOn(context, 'close').mockRejectedValueOnce(
            new Error(
              'browserContext.close: Protocol error (Target.disposeBrowserContext): Failed to find context with id 1A',
            ),
          )
          throw error
        }),
      ).rejects.toBe(error)
    })
    expect(consoleError).toHaveBeenCalledTimes(0)
  })

  it('throws the error of the close after a func that passed', async () => {
    await useBrowser({ browserType: chromium })(async browser => {
      await expect(
        useBrowserContext({ browser })(context => {
          vi.spyOn(context, 'close').mockRejectedValueOnce(errorClose)
        }),
      ).rejects.toBe(errorClose)
      expect(browser.contexts()).toHaveLength(0)
    })
  })
})
