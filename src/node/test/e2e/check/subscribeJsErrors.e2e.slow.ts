import { describe, expect, it } from 'vitest'
import {
  type BrowserType,
  chromium,
  firefox,
  type Page,
  webkit,
} from 'playwright'
import { useBrowser } from '../test/useBrowser'
import { useBrowserContext } from '../test/useBrowserContext'
import { subscribeJsErrors } from './subscribeJsErrors'

// Playwright answers every request to this site, so the test needs no server
const SITE = 'https://example.test'
const PAGES: Record<string, string> = {
  // The image gets a page in place of an image
  '/errors': `<!DOCTYPE html>
    <script>
      // The listeners of the page do not hide its errors
      for (const name of ['error', 'unhandledrejection']) {
        addEventListener(name, event => event.stopImmediatePropagation(), true)
      }
    </script>
    <script>throw new TypeError('thrown')</script>
    <script>Promise.reject(new Error('rejected'))</script>
    <script>
      dispatchEvent(new ErrorEvent('error', { message: 'only a message' }))
      const item = { a: { b: { c: { id: 1n } } } }
      console.error('%s with', 'Item', item, new Error('logged'))
      console.warn('warned')
    </script>
    <img src="/frame">
    <iframe src="/frame"></iframe>`,
  '/frame': `<script>throw new Error('thrown in a frame')</script>`,
  '/console': `<script>
      console.error('left out')
      console.error('kept')
    </script>`,
}

describe('subscribeJsErrors', { timeout: 60 * 1000 }, () => {
  for (const browserType of [chromium, firefox, webkit]) {
    it(`names every error of a page and its frames with its place, in ${browserType.name()}`, async () => {
      await usePage(browserType, async page => {
        const consoleTexts: string[] = []
        page.on('console', message => {
          consoleTexts.push(message.text())
        })
        const errors: string[] = []
        await subscribeJsErrors({
          page,
          onError: error => {
            errors.push(error.message)
          },
        })
        await page.goto(`${SITE}/errors`)
        const expected = [
          /^window error: TypeError: thrown\n.*https:\/\/example\.test\/errors/u,
          /^window error: Error: thrown in a frame\n.*https:\/\/example\.test\/frame/u,
          /^window unhandledrejection: Error: rejected\n.*https:\/\/example\.test\/errors/u,
          /^window error: only a message$/u,
          /^element error: <img src="\/frame">$/u,
          /^console\.error: Item with \{\s+a: \{ b: \{ c: \{ id: 1n \} \} \}\s+\} Error: logged\n.*https:\/\/example\.test\/errors/u,
          /^console\.warn: warned$/u,
        ].map((o): unknown => expect.stringMatching(o))
        await expect
          .poll(() => errors)
          .toEqual(expect.arrayContaining(expected))
        expect(errors).toHaveLength(expected.length)
        // The console of the page still prints
        expect(consoleTexts).toContain('warned')
      })
    })
  }

  it('filter gets the url of the page and the text of an error, and can leave the error out', async () => {
    await usePage(chromium, async page => {
      const errors: string[] = []
      await subscribeJsErrors({
        page,
        filter: ({ url, error }) =>
          url.href === `${SITE}/console` && error !== 'console.error: left out',
        onError: error => {
          errors.push(error.message)
        },
      })
      await page.goto(`${SITE}/console`)
      await expect.poll(() => errors).toEqual(['console.error: kept'])
    })
  })

  it('every subscription of a page gets its errors, and their stack shows who subscribed', async () => {
    await usePage(chromium, async page => {
      const errors: Error[] = []
      for (let i = 0; i < 2; i++) {
        await subscribeJsErrors({
          page,
          onError: error => {
            errors.push(error)
          },
        })
      }
      await page.goto(`${SITE}/frame`)
      await expect.poll(() => errors).toHaveLength(2)
      errors.forEach(({ message, stack }) => {
        expect(message).toContain('thrown in a frame')
        expect(stack).toContain(`Error: ${message}\n`)
        expect(stack).toContain('subscribeJsErrors.e2e.slow')
      })
    })
  })

  it('an error that filter or onError throws is an uncaught exception', async () => {
    const errorFilter = new Error('filter')
    const errorOnError = new Error('onError')
    const uncaught: unknown[] = []
    function onUncaughtException(error: unknown) {
      uncaught.push(error)
    }
    process.on('uncaughtException', onUncaughtException)
    try {
      await usePage(chromium, async page => {
        await subscribeJsErrors({
          page,
          filter: () => {
            throw errorFilter
          },
          onError: () => {},
        })
        await subscribeJsErrors({
          page,
          onError: () => {
            throw errorOnError
          },
        })
        await page.goto(`${SITE}/frame`)
        await expect
          .poll(() => uncaught)
          .toEqual(expect.arrayContaining([errorFilter, errorOnError]))
        expect(uncaught).toHaveLength(2)
      })
    } finally {
      process.off('uncaughtException', onUncaughtException)
    }
  })
})

async function usePage(
  browserType: BrowserType,
  func: (page: Page) => Promise<void>,
) {
  await useBrowser({ browserType })(async browser => {
    await useBrowserContext({ browser })(async context => {
      await context.route('**/*', async route => {
        const { pathname } = new URL(route.request().url())
        await route.fulfill({
          contentType: 'text/html',
          body: PAGES[pathname],
        })
      })
      await func(await context.newPage())
    })
  })
}
