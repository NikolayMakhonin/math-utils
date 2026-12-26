import * as path from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { chromium } from 'playwright'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { useBrowser } from './useBrowser'
import { useBrowserContext } from './useBrowserContext'
import { testPage, type TestPageArgs, type TestPageFuncArgs } from './testPage'

describe('testPage', { timeout: 30 * 1000 }, () => {
  beforeEach(() => {
    // The log of initPage
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('names the browser and the page of a script error once', async () => {
    await usePageArgs(async args => {
      const result = testPage({
        ...args,
        func: async ({ page }) => {
          await page.goto(
            'data:text/html,<script>throw new Error("page error")</script>',
          )
        },
      })
      await expect(result).rejects.toThrow(
        /^Error in \(chromium\) data:text\/html,.*\nwindow error: Error: page error\n/u,
      )
    })
  })

  it('fails when a request of the page failed, although func passed, unless the filters leave the request out', async () => {
    await usePageArgs(async args => {
      await args.page.route('**/*', async route => {
        await route.fulfill({ status: 404, body: 'Not found' })
      })
      async function func({ page }: TestPageFuncArgs) {
        await page.goto('https://example.test/')
      }
      await expect(testPage({ ...args, func })).rejects.toThrow(
        '404 https://example.test/',
      )
      await testPage({ ...args, func, filters: { http: { urlFilters: [] } } })
    })
  })

  it('names the browser, the page, and its file in the error that func throws', async () => {
    await usePageArgs(async args => {
      const prefix = `Error in (chromium) about:blank\n    at _ (${path.resolve('page.html')}:0:0)\n`
      const errorWithoutStack = new Error('text')
      delete errorWithoutStack.stack
      for (const error of [
        new TypeError('text'),
        errorWithoutStack,
        // The message of this class has no setter
        new DOMException('text', 'TimeoutError'),
      ]) {
        const { stack } = error
        await expect(
          testPage({
            ...args,
            pageFilePath: 'page.html',
            func: () => Promise.reject(error),
          }),
        ).rejects.toBe(error)
        // The property has the attributes of the message of a new Error, so other code can change it again
        expect(Object.getOwnPropertyDescriptor(error, 'message')).toEqual({
          value: `${prefix}text`,
          writable: true,
          enumerable: false,
          configurable: true,
        })
        expect(error.stack).toBe(`${prefix}${stack ?? 'text'}`)
      }
    })
  })

  it('does not change a thrown value that is no error, and the reason of an abort from outside', async () => {
    await usePageArgs(async args => {
      await expect(
        testPage({ ...args, func: () => Promise.reject('text') }),
      ).rejects.toBe('text')

      const abortController = new AbortControllerFast()
      const reason = new Error('reason')
      await expect(
        testPage({
          ...args,
          abortSignal: abortController.signal,
          func: () => {
            abortController.abort(reason)
          },
        }),
      ).rejects.toBe(reason)
      expect(reason.message).toBe('reason')
    })
  })
})

async function usePageArgs(
  func: (args: Omit<TestPageArgs, 'func'>) => Promise<void>,
) {
  await useBrowser({ browserType: chromium })(async browser => {
    await useBrowserContext({ browser })(async context => {
      const page = await context.newPage()
      await func({ browser, context, contextOptions: {}, page })
    })
  })
}
