import { describe, expect, it } from 'vitest'
import {
  type BrowserType,
  chromium,
  firefox,
  type Page,
  webkit,
} from 'playwright'
import { delay } from 'src/common/async/wait/delay'
import { useBrowser } from '../test/useBrowser'
import { useBrowserContext } from '../test/useBrowserContext'
import { subscribeHttpErrors } from './subscribeHttpErrors'

// Playwright answers every request to these sites, so the test needs no server
const SITE = 'https://example.test'
const SITE_OTHER = 'https://other.test'
const PAGES: Record<string, string> = {
  '/failures': `<!DOCTYPE html>
    <img src="/missing/image">
    <img src="${SITE_OTHER}/missing/image">
    <script src="${SITE_OTHER}/refused/script"></script>
    <p style="background: url(/missing/background)">text</p>
    <iframe src="/frame"></iframe>
    <script>
      fetch('/missing/data').catch(() => {})
      fetch('/refused/data').catch(() => {})
      fetch('/bad-request').catch(() => {})
    </script>`,
  '/frame': '<img src="/missing/image-of-frame">',
  '/slow-image': '<img src="/slow">',
  '/empty': '',
}

describe('subscribeHttpErrors', { timeout: 60 * 1000 }, () => {
  for (const browserType of [chromium, firefox, webkit]) {
    const name = browserType.name()

    it(`names every failed request of a page, in ${name}`, async () => {
      await testPageErrors(browserType, async (page, errors) => {
        await page.goto(`${SITE}/failures`)
        const expected = [
          `400 ${SITE}/bad-request`,
          `404 ${SITE}/missing/background`,
          `404 ${SITE}/missing/data`,
          `404 ${SITE}/missing/image`,
          `404 ${SITE}/missing/image-of-frame`,
          `404 ${SITE_OTHER}/missing/image`,
          `no answer ${SITE}/refused/data`,
          `no answer ${SITE_OTHER}/refused/script`,
        ]
        await expect.poll(() => new Set(errors)).toEqual(new Set(expected))
        expect(errors).toHaveLength(expected.length)
      })
    })

    it(`leaves out requests that the page cancels, and everything after the end of the subscription, in ${name}`, async () => {
      await testPageErrors(browserType, async (page, errors, unsubscribe) => {
        await Promise.all([
          page.waitForRequest(`${SITE}/slow`),
          page.goto(`${SITE}/slow-image`, { waitUntil: 'commit' }),
        ])
        await page.goto(`${SITE}/empty`)
        await page.evaluate(async () => {
          const abortController = new AbortController()
          const promise = fetch('/slow', { signal: abortController.signal })
          // Firefox reports only a request that it has sent already
          setTimeout(() => {
            abortController.abort()
          }, 100)
          await promise.catch(() => {})
        })
        // The page itself
        await page.goto(`${SITE}/missing/page`)
        await expect.poll(() => errors).toEqual([`404 ${SITE}/missing/page`])

        unsubscribe()
        await page.goto(`${SITE}/failures`)
        expect(errors).toHaveLength(1)
      })
    })
  }
})

/** Calls func with a page whose failed requests it collects in errors as texts */
async function testPageErrors(
  browserType: BrowserType,
  func: (
    page: Page,
    errors: string[],
    unsubscribe: () => void,
  ) => Promise<void>,
) {
  await useBrowser({ browserType })(async browser => {
    await useBrowserContext({ browser })(async context => {
      await context.route('**/*', async route => {
        const { pathname } = new URL(route.request().url())
        if (pathname.startsWith('/refused/')) {
          await route.abort('connectionrefused')
        } else if (pathname.startsWith('/missing/')) {
          // Without a body, page.goto to such a page waits in Firefox until its timeout
          await route.fulfill({ status: 404, body: 'Not found' })
        } else if (pathname === '/bad-request') {
          await route.fulfill({ status: 400, body: 'Bad request' })
        } else if (pathname === '/slow') {
          await delay(500)
          // The page has cancelled this request by now
          await route.fulfill().catch(() => {})
        } else {
          await route.fulfill({
            contentType: 'text/html',
            body: PAGES[pathname],
          })
        }
      })
      const page = await context.newPage()
      const errors: string[] = []
      const unsubscribe = subscribeHttpErrors({
        page,
        onError: ({ url, error }) => {
          // Each browser has a text of its own for a request without an answer
          const isRefused = /refused|blocked/iu.test(error)
          errors.push(`${isRefused ? 'no answer' : error} ${url.href}`)
        },
      })
      await func(page, errors, unsubscribe)
    })
  })
}
