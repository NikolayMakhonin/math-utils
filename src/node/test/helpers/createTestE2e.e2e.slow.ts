import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { chromium, type Browser } from 'playwright'
import { AbortControllerFast, AbortError } from '@flemist/abort-controller-fast'
import { Pool } from 'src/common/async/pool/Pool'
import { priorityCreate } from 'src/common/async/priority/Priority'
import { AbortSignalMock } from 'src/common/test/AbortSignalMock'
import { useBrowser } from '../e2e/test/useBrowser'
import { createTestE2e, type TestE2ePageArgs } from './createTestE2e'

describe('createTestE2e', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it(
    'runs a test after an earlier test failed',
    { timeout: 60 * 1000 },
    async () => {
      let countRuns = 0
      const testE2e = createTestE2e<{ shouldFail: boolean }>(({ args }) => {
        countRuns++
        if (args.shouldFail) {
          throw new Error('[test] failed test')
        }
      })
      await useBrowser({ browserType: chromium })(async browser => {
        const testArgs = getTestArgs(browser)
        await expect(
          testE2e({ ...testArgs, shouldFail: true }),
        ).rejects.toThrow('[test] failed test')
        await testE2e({ ...testArgs, shouldFail: false })
      })
      expect(countRuns).toBe(2)
      expect(getEvents()).toEqual(['START', 'ERROR', 'START', 'END'])
    },
  )

  it(
    'fails when the test function throws an AbortError without an abort of the test',
    { timeout: 60 * 1000 },
    async () => {
      const testE2e = createTestE2e(() => {
        throw new AbortError('[test] an operation inside the test was aborted')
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
      // The test that waits for the pool never starts
      expect(getEvents()).toEqual(['START', 'ABORTED'])
    },
  )

  it(
    'ends when the signal of the call aborts, also in a page that the test has opened itself',
    { timeout: 20 * 1000 },
    async () => {
      const abortController = new AbortControllerFast()
      const testE2e = createTestE2e(async ({ page, context }) => {
        await page.close()
        const pageOther = await context.newPage()
        abortController.abort('reason')
        // Only the abort ends this wait
        await pageOther.waitForFunction(() => false, null, { timeout: 0 })
      })
      await useBrowser({ browserType: chromium })(async browser => {
        await testE2e(getTestArgs(browser), abortController.signal)
      })
    },
  )

  it(
    'passes its arguments to the test function, and logs the start and the end',
    { timeout: 60 * 1000 },
    async () => {
      const argsPassed: TestE2ePageArgs<{ id: number }>[] = []
      const testE2e = createTestE2e<{ id: number }>(async args => {
        argsPassed.push(args)
        const userAgent = await args.page.evaluate(() => navigator.userAgent)
        expect(userAgent).toBe('test')
      })
      const contextOptions = { userAgent: 'test' }
      const filters = { js: null }
      await useBrowser({ browserType: chromium })(async browser => {
        await testE2e({
          ...getTestArgs(browser),
          contextOptions,
          filters,
          id: 1,
        })
        expect(argsPassed).toHaveLength(1)
        const [{ page, context, abortSignal, checkErrors, ...args }] =
          argsPassed
        expect(args).toEqual({
          browser,
          contextOptions,
          filters,
          url: 'about:blank',
          args: { id: 1 },
        })
        expect(page.context()).toBe(context)
        expect(abortSignal.aborted).toBe(false)
        await checkErrors()
      })
      expect(getEvents()).toEqual(['START', 'END'])
    },
  )

  it(
    'the waiting tests start in the order of their priorities',
    { timeout: 60 * 1000 },
    async () => {
      const ids: number[] = []
      const testE2e = createTestE2e<{ id: number }>(({ args }) => {
        ids.push(args.id)
      })
      await useBrowser({ browserType: chromium })(async browser => {
        const testArgs = getTestArgs(browser)
        await Promise.all([
          testE2e({ ...testArgs, id: 0 }),
          testE2e({ ...testArgs, id: 2, priority: priorityCreate(2) }),
          testE2e({ ...testArgs, id: 1, priority: priorityCreate(1) }),
        ])
      })
      expect(ids).toEqual([0, 1, 2])
    },
  )

  it(
    'fails when the context does not close after an abort',
    { timeout: 60 * 1000 },
    async () => {
      const abortController = new AbortControllerFast()
      const errorClose = new Error('close')
      const testE2e = createTestE2e(async ({ context, page }) => {
        // Only the first close fails. Vitest would handle the rejection of a mock itself, and hide that nothing else does
        context.close = () => {
          Reflect.deleteProperty(context, 'close')
          return Promise.reject(errorClose)
        }
        abortController.abort('reason')
        // The test goes on for a while, because its page is still open
        await page.waitForTimeout(100)
      })
      await useBrowser({ browserType: chromium })(async browser => {
        await expect(
          testE2e(getTestArgs(browser), abortController.signal),
        ).rejects.toBe(errorClose)
      })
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

/** Gives the events that createTestE2e has logged for the tests of getTestArgs, such as START */
function getEvents() {
  return vi.mocked(console.log).mock.calls.map(([text]) => {
    const pattern =
      /^\[test\]\[createTestE2e\] (?<event>[A-Z]+)(?: \[\d+\])? test \(chromium\): about:blank$/u
    return pattern.exec(String(text))?.groups?.event
  })
}

/** The arguments of a call of a test of about:blank in the browser, with a pool of its own */
function getTestArgs(browser: Browser) {
  return {
    browser,
    contextOptions: {},
    name: 'test',
    url: 'about:blank',
    pool: new Pool(1),
  }
}
