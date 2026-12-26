import { describe, expect, it, vi } from 'vitest'
import { type Browser, chromium, type LaunchOptions } from 'playwright'
import { useBrowser } from './useBrowser'

describe('useBrowser', () => {
  const error = new Error('func')

  it('base', async () => {
    let browser!: Browser
    const userAgent = await useBrowser<string>({
      browserType: chromium,
      options: { args: ['--user-agent=test'] },
    })(async o => {
      browser = o
      const page = await browser.newPage()
      return page.evaluate(() => navigator.userAgent)
    })
    expect(userAgent).toBe('test')
    expect(browser.isConnected()).toBe(false)
  })

  it('closes the browser after an error of func', async () => {
    let browser!: Browser
    await expect(
      useBrowser({ browserType: chromium })(o => {
        browser = o
        throw error
      }),
    ).rejects.toBe(error)
    expect(browser.isConnected()).toBe(false)
  })

  describe('tells Firefox to ignore a Shift key that is pressed at its start', () => {
    async function test(
      getEnv: () => LaunchOptions['env'],
      expected: Record<string, string>,
    ) {
      vi.stubEnv('TEST_USE_BROWSER', 'process')
      const launch = vi.spyOn(chromium, 'launch')
      try {
        await useBrowser({
          browserType: chromium,
          options: { env: getEnv() },
        })(() => {})
        const env = launch.mock.calls[0]?.[0]?.env
        // A comparison of the whole env would print the variables of the computer when it fails
        expect({
          TEST_USE_BROWSER: env?.TEST_USE_BROWSER,
          MOZ_DISABLE_SAFE_MODE_KEY: env?.MOZ_DISABLE_SAFE_MODE_KEY,
        }).toEqual(expected)
      } finally {
        launch.mockRestore()
        vi.unstubAllEnvs()
      }
    }

    it('with the variables of the process', async () => {
      await test(() => undefined, {
        TEST_USE_BROWSER: 'process',
        MOZ_DISABLE_SAFE_MODE_KEY: '1',
      })
    })

    it('with other variables in the options', async () => {
      await test(() => ({ ...process.env, TEST_USE_BROWSER: 'options' }), {
        TEST_USE_BROWSER: 'options',
        MOZ_DISABLE_SAFE_MODE_KEY: '1',
      })
    })

    it('unless the options set the same variable', async () => {
      await test(() => ({ ...process.env, MOZ_DISABLE_SAFE_MODE_KEY: '' }), {
        TEST_USE_BROWSER: 'process',
        MOZ_DISABLE_SAFE_MODE_KEY: '',
      })
    })
  })

  describe('waits for the delay on error before it closes the browser', () => {
    type UseBrowserContext =
      typeof import('./useBrowserContext').useBrowserContext

    async function test(
      func: (
        browser: Browser,
        fail: () => never,
        useBrowserContext: UseBrowserContext,
      ) => unknown,
    ) {
      const delayTime = 1000
      // A process has only one delay on error, so each test gets modules of its own
      vi.resetModules()
      const { delayOnErrorSet } = await import('./delayOnError')
      const { useBrowser: useBrowserWithDelay } = await import('./useBrowser')
      const { useBrowserContext } = await import('./useBrowserContext')
      delayOnErrorSet(delayTime)
      let timeError = 0
      function fail(): never {
        timeError = performance.now()
        throw error
      }
      try {
        await useBrowserWithDelay({ browserType: chromium })(async browser => {
          await func(browser, fail, useBrowserContext)
        })
      } finally {
        // A close of the browser without the wait takes far less than half of the delay
        expect(performance.now() - timeError).toBeGreaterThan(delayTime / 2)
      }
    }

    it('func fails in useBrowserContext', async () => {
      await expect(
        test((browser, fail, useBrowserContext) =>
          useBrowserContext({ browser })(fail),
        ),
      ).rejects.toBe(error)
    })

    it('func fails outside of useBrowserContext', async () => {
      await expect(test((_, fail) => fail())).rejects.toBe(error)
    })

    it('func handles the error of useBrowserContext itself', async () => {
      await test(async (browser, fail, useBrowserContext) => {
        await expect(useBrowserContext({ browser })(fail)).rejects.toBe(error)
      })
    })
  })
})
