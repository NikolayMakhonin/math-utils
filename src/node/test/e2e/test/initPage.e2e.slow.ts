import * as path from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  type BrowserType,
  chromium,
  firefox,
  type Page,
  webkit,
} from 'playwright'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { delay } from 'src/common/async/wait/delay'
import { useBrowser } from './useBrowser'
import { useBrowserContext } from './useBrowserContext'
import { type Filters, initPage } from './initPage'

// Playwright answers every request to this site, so the test needs no server
const SITE = 'https://example.test'

describe('initPage', { timeout: 30 * 1000 }, () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('checkErrors names the failed requests that pass the filters, also of a page that the test has left', async () => {
    const page404 = `404 ${SITE}/missing/page`
    const data404 = `404 ${SITE}/missing/data`
    const data500 = `500 ${SITE}/broken/data`
    const cases: [http: Filters['http'], expected: string[]][] = [
      [null, [page404, data404, data500]],
      [{ urlFilters: [] }, []],
      [{ urlFilters: [{ value: true, pattern: /data/u }] }, [data404, data500]],
      [
        {
          urlFilters: [
            { value: true, pattern: /^https:/u },
            { value: false, pattern: /broken/u },
          ],
        },
        [page404, data404],
      ],
      [
        {
          urlFilters: [
            { value: false, pattern: /broken/u },
            { value: true, pattern: /data/u },
          ],
        },
        [data404, data500],
      ],
      // A pattern with this flag remembers where it has matched last
      [
        { urlFilters: [{ value: true, pattern: /data/gu }] },
        [data404, data500],
      ],
      [{ errorFilter: ({ error }) => error === '404' }, [page404, data404]],
      [
        {
          urlFilters: [{ value: true, pattern: /data/u }],
          errorFilter: ({ url, error }) =>
            url.pathname.startsWith('/missing') && error === '404',
        },
        [data404],
      ],
    ]
    await usePage(chromium, async page => {
      const inits = await Promise.all(
        cases.map(([http]) => initPage({ page, filters: { http } })),
      )
      await page.goto(`${SITE}/missing/page`)
      await page.goto(SITE)
      await page.evaluate(async () => {
        await fetch('/missing/data')
        await fetch('/broken/data')
      })
      for (let i = 0; i < cases.length; i++) {
        const message = await inits[i].checkErrors().then(() => '', String)
        expect(message.split('\n').slice(1)).toEqual(cases[i][1])
      }
    })
  })

  it('abortSignal aborts with the first error of a script that passes the filter, and checkErrors throws this error', async () => {
    await usePage(chromium, async page => {
      const [all, filtered] = await Promise.all([
        initPage({ page }),
        initPage({
          page,
          filters: { js: { filter: ({ error }) => !error.includes('1') } },
        }),
      ])
      await page.goto(SITE)
      await all.checkErrors()
      await page.evaluate(() => {
        console.error('1')
        console.error('2')
      })
      await expect(all.checkErrors()).rejects.toThrow('console.error: 1')
      await expect(all.checkErrors()).rejects.toBe(all.abortSignal.reason)
      await expect(filtered.checkErrors()).rejects.toThrow('console.error: 2')
    })
  })

  it('abortSignal aborts with the given signal, and checkErrors throws the reason', async () => {
    await usePage(chromium, async page => {
      const abortController = new AbortControllerFast()
      const { abortSignal, checkErrors } = await initPage({
        page,
        abortSignal: abortController.signal,
      })
      await checkErrors()
      const reason = new Error('reason')
      abortController.abort(reason)
      expect(abortSignal.reason).toBe(reason)
      await expect(checkErrors()).rejects.toBe(reason)
    })
  })

  it('checkErrors waits for the errors of the work that the page has begun', async () => {
    await usePage(chromium, async page => {
      const { checkErrors } = await initPage({ page })
      await page.goto(SITE)
      await page.evaluate(() => {
        setTimeout(() => {
          const timeEnd = performance.now() + 200
          while (performance.now() < timeEnd) {
            // The page is busy
          }
          throw new Error('late')
        })
      })
      await expect(checkErrors()).rejects.toThrow('window error: Error: late')
    })
  })

  it('checkErrors works after the page is closed', async () => {
    await usePage(chromium, async page => {
      const { checkErrors } = await initPage({ page })
      await page.close()
      await expect(checkErrors()).resolves.toBeUndefined()
    })
  })

  it('logs each error at once, with the browser, the page, and its file', async () => {
    await usePage(chromium, async page => {
      const { abortSignal } = await initPage({
        page,
        pageFilePath: 'page.html',
      })
      await page.goto(SITE)
      await page.evaluate(async () => {
        await fetch('/missing/data')
        console.error('text')
      })
      const prefix = `[test][initPage] Error in (chromium) ${SITE}/\n    at _ (${path.resolve('page.html')}:0:0)\n`
      expect(vi.mocked(console.error).mock.calls).toEqual([
        [`${prefix}404 ${SITE}/missing/data`],
        [prefix, abortSignal.reason],
      ])
    })
  })

  for (const browserType of [chromium, firefox, webkit]) {
    it(`logs nothing about a request that the end of the context cancels, in ${browserType.name()}`, async () => {
      await usePage(browserType, async page => {
        await initPage({ page })
        await page.goto(SITE)
        await page.evaluate(() => {
          void fetch('/slow')
        })
      })
      expect(console.error).toHaveBeenCalledTimes(0)
    })
  }
})

async function usePage(
  browserType: BrowserType,
  func: (page: Page) => Promise<void>,
) {
  await useBrowser({ browserType })(async browser => {
    await useBrowserContext({ browser })(async context => {
      await context.route('**/*', async route => {
        const { pathname } = new URL(route.request().url())
        if (pathname === '/slow') {
          await delay(1000)
        }
        await route
          .fulfill({
            status: pathname.startsWith('/missing')
              ? 404
              : pathname.startsWith('/broken')
                ? 500
                : 200,
            contentType: 'text/html',
            body: 'text',
          })
          // The context has cancelled the slow request by now
          .catch(() => {})
      })
      await func(await context.newPage())
    })
    // The events of the closed context would come by now
    await delay(300)
  })
}
