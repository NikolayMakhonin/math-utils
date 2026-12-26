import { describe, expect, it, vi } from 'vitest'
import { type Browser, chromium } from 'playwright'
import { Pool } from 'src/common/async/pool/Pool'
import { useBrowser } from '../e2e/test/useBrowser'
import { createTestE2eVariants } from './createTestE2eVariants'

describe('createTestE2eVariants', () => {
  it('runs the test with every combination of the arguments', async () => {
    const calls: string[] = []
    // The test has no arguments of its own
    const testVariants = createTestE2eVariants(({ url, contextOptions }) => {
      calls.push(`${url} ${contextOptions.locale}`)
    })
    await useBrowser({ browserType: chromium })(async browser => {
      const { iterations } = await testVariants({
        ...getTemplates(browser),
        contextOptions: [{ locale: 'en' }, { locale: 'uk' }],
        url: ['about:blank#1', 'about:blank#2'],
      })({ parallel: 4, log: false })
      expect(iterations).toBe(4)
    })
    expect(calls).toHaveLength(4)
    expect(new Set(calls)).toEqual(
      new Set([
        'about:blank#1 en',
        'about:blank#1 uk',
        'about:blank#2 en',
        'about:blank#2 uk',
      ]),
    )
  })

  it('an error of one variant ends the variants beside it, and the run throws this error', async () => {
    const error = new Error('failed variant')
    const started: number[] = []
    const ended: number[] = []
    const testVariants = createTestE2eVariants<{ index: number }>(
      async ({ page, args: { index } }) => {
        started.push(index)
        if (index === 2) {
          await vi.waitUntil(() => started.length === 3, { timeout: 30 * 1000 })
          throw error
        }
        try {
          // Only the abort ends this wait
          await page.waitForFunction(() => false, null, { timeout: 0 })
        } finally {
          ended.push(index)
        }
      },
    )
    await useBrowser({ browserType: chromium })(async browser => {
      await expect(
        testVariants({ ...getTemplates(browser), index: [0, 1, 2] })({
          parallel: 3,
          log: false,
          pauseDebuggerOnError: false,
        }),
      ).rejects.toBe(error)
    })
    expect(new Set(ended)).toEqual(new Set([0, 1]))
  })
})

function getTemplates(browser: Browser) {
  return {
    browser: [browser],
    contextOptions: [{}],
    name: ['test'],
    url: ['about:blank'],
    filters: [null],
    pool: [new Pool(4)],
    priority: [null],
  }
}
