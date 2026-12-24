import { describe, it, expect } from 'vitest'
import { chromium, type Browser } from 'playwright'
import { AbortControllerFast, AbortError } from '@flemist/abort-controller-fast'
import { Pool } from 'src/common/async/pool/Pool'
import { withTimeout } from 'src/common/async/timeout/withTimeout'
import { AbortSignalMock } from 'src/common/test/AbortSignalMock'
import { useBrowser } from '../e2e/test/useBrowser'
import { createTestE2e } from './createTestE2e'

describe('createTestE2e', () => {
  it(
    'runs a test after an earlier test failed',
    { timeout: 60 * 1000 },
    async () => {
      let countRuns = 0
      const testE2e = createTestE2e<{ shouldFail: boolean }>(
        async ({ args }) => {
          countRuns++
          if (args.shouldFail) {
            throw new Error('[test] failed test')
          }
        },
      )
      await useBrowser({ browserType: chromium })(async browser => {
        const testArgs = getTestArgs(browser)
        await expect(
          testE2e({ ...testArgs, shouldFail: true }),
        ).rejects.toThrow('[test] failed test')
        await testE2e({ ...testArgs, shouldFail: false })
      })
      expect(countRuns).toBe(2)
    },
  )

  it(
    'fails when the test function throws an AbortError without an abort of the test, such as a timeout',
    { timeout: 60 * 1000 },
    async () => {
      const testE2e = createTestE2e(async () => {
        await withTimeout(() => new Promise(() => {}), { timeout: 10 })
      })
      await useBrowser({ browserType: chromium })(async browser => {
        await expect(testE2e(getTestArgs(browser))).rejects.toThrow(AbortError)
      })
    },
  )

  it(
    'ends without an error when the signal of the call aborts, while the test waits for the pool and while it runs',
    { timeout: 60 * 1000 },
    async () => {
      const abortController = new AbortControllerFast()
      let countRuns = 0
      const testE2e = createTestE2e(async ({ page }) => {
        countRuns++
        abortController.abort('reason')
        // The abort closes the page, which ends this wait
        await page.waitForFunction(() => false)
      })
      await useBrowser({ browserType: chromium })(async browser => {
        // The pool lets one of the two tests run at a time
        const testArgs = getTestArgs(browser)
        await Promise.all([
          testE2e(testArgs, abortController.signal),
          testE2e(testArgs, abortController.signal),
        ])
      })
      expect(countRuns).toBe(1)
    },
  )

  it(
    'leaves no subscription on the signal of the call after the test',
    { timeout: 60 * 1000 },
    async () => {
      const testE2e = createTestE2e<{ shouldFail: boolean }>(({ args }) => {
        if (args.shouldFail) {
          throw new Error('[test] failed test')
        }
      })
      const abortSignal = new AbortSignalMock()
      await useBrowser({ browserType: chromium })(async browser => {
        await testE2e(
          { ...getTestArgs(browser), shouldFail: false },
          abortSignal,
        )
        expect(abortSignal.subscriptionCount).toBe(0)
        await expect(
          testE2e({ ...getTestArgs(browser), shouldFail: true }, abortSignal),
        ).rejects.toThrow('[test] failed test')
        expect(abortSignal.subscriptionCount).toBe(0)
      })
    },
  )
})

/** The arguments of a call of a test of about:blank in the browser, with a pool of its own */
function getTestArgs(browser: Browser) {
  return {
    browser,
    contextOptions: {},
    name: 'test',
    url: 'about:blank',
    pool: new Pool(1),
    // Empty url filters leave out every resource of the check of http errors
    filters: { http: { urlFilters: [] } },
  }
}
