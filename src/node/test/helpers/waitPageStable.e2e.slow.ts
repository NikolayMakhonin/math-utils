import { describe, it, expect } from 'vitest'
import {
  chromium,
  firefox,
  webkit,
  type BrowserContext,
  type BrowserType,
  type Page,
} from 'playwright'
import { TimeoutError } from 'src/common/async/timeout/TimeoutError'
import { delay } from 'src/common/async/wait/delay'
import { useBrowser } from '../e2e/test/useBrowser'
import { useBrowserContext } from '../e2e/test/useBrowserContext'
import { waitPageStable, type WaitPageStableOptions } from './waitPageStable'

type ObserveOptions = Pick<WaitPageStableOptions, 'mutation' | 'resource'>
type PageName = keyof typeof PAGES

// Playwright answers every request to this origin, so the tests need no server
const ORIGIN = 'https://example.test'
const PAGES = {
  // Without the empty icon, Firefox loads favicon.ico at any later time, and counts it as a resource of the page
  text:
    '<link rel="icon" href="data:,">' +
    '<div id="parent"><p id="child">text</p></div>' +
    '<iframe srcdoc="text"></iframe>',
  empty: '',
  image: '<img src="/image.png">',
}

describe('waitPageStable', () => {
  // The sets of options whose waits run at the same time in one page
  const OPTIONS: Record<string, ObserveOptions> = {
    none: {},
    childList: { mutation: { childList: true, selector: '#parent' } },
    'childList, subtree': {
      mutation: { childList: true, subtree: true, selector: '#parent' },
    },
    attributes: { mutation: { attributes: true, selector: '#parent' } },
    'attributes, subtree': {
      mutation: { attributes: true, subtree: true, selector: '#parent' },
    },
    // Counts no change, because the text node is a descendant of the element
    characterData: { mutation: { characterData: true, selector: '#child' } },
    'characterData, subtree': {
      mutation: { characterData: true, subtree: true, selector: '#parent' },
    },
    'attributes of the root': { mutation: { attributes: true } },
    'whole document': {
      mutation: {
        childList: true,
        attributes: true,
        characterData: true,
        subtree: true,
      },
    },
    resource: { resource: { resource: true } },
    'navigation, paint': { resource: { navigation: true, paint: true } },
    longTask: { resource: { longTask: true } },
  }

  for (const browserType of [chromium, firefox, webkit]) {
    it(
      `counts the changes that the options name, in ${browserType.name()}`,
      { timeout: 60 * 1000 },
      async () => {
        await usePageContext(browserType, async context => {
          await Promise.all([
            // A child of the element
            testChange(context, () => {
              document.querySelector('#parent')!.append('x')
            }, ['childList', 'childList, subtree', 'whole document']),
            // A child of a descendant
            testChange(context, () => {
              document.querySelector('#child')!.append('x')
            }, ['childList, subtree', 'whole document']),
            // An assignment to textContent replaces the text node, so it changes the childs
            testChange(context, () => {
              document.querySelector('#child')!.textContent = 'x'
            }, ['childList, subtree', 'whole document']),
            // An edit of a text node in place
            testChange(context, () => {
              document.querySelector('#child')!.firstChild!.nodeValue = 'x'
            }, ['characterData, subtree', 'whole document']),
            // An attribute of the element
            testChange(context, () => {
              document.querySelector('#parent')!.setAttribute('title', 'x')
            }, ['attributes', 'attributes, subtree', 'whole document']),
            // An attribute of a descendant
            testChange(context, () => {
              document.querySelector('#child')!.setAttribute('title', 'x')
            }, ['attributes, subtree', 'whole document']),
            // An attribute of the root element
            testChange(context, () => {
              document.documentElement.setAttribute('title', 'x')
            }, ['attributes of the root', 'whole document']),
            // A change outside of the element
            testChange(context, () => {
              document.body.append('x')
            }, ['whole document']),
            // A change inside a frame of the page
            testChange(context, () => {
              window.frames[0].document.body.append('x')
            }, []),
            // A loaded resource
            testChange(context, () => {
              void fetch('/data')
            }, ['resource']),
            // A task longer than 50 ms, which exclusively Chromium reports
            testChange(
              context,
              () => {
                const timeEnd = performance.now() + 60
                while (performance.now() < timeEnd) {
                  // Keeps the thread of the page busy
                }
              },
              browserType === chromium ? ['longTask'] : [],
            ),
          ])
        })
      },
    )

    it(
      `resolves when stableTime has passed since the last change, also after page.clock.setFixedTime, in ${browserType.name()}`,
      { timeout: 60 * 1000 },
      async () => {
        await usePageContext(browserType, async context => {
          await context.clock.setFixedTime('2026-01-01')
          await Promise.all([
            testLastChange(
              context,
              'text',
              { mutation: { childList: true, subtree: true } },
              appendTextLater,
            ),
            // The first text of an empty page gives its first paint
            testLastChange(
              context,
              'empty',
              { resource: { paint: true } },
              appendTextLater,
            ),
            // The slow image delays the load event of the page
            testLastChange(
              context,
              'image',
              { resource: { navigation: true } },
              () => {
                window.addEventListener('load', () => {
                  document.body.dataset.timeLastChange = String(
                    performance.now(),
                  )
                })
              },
            ),
          ])
        })
      },
    )

    it(
      `rejects after timeout, for an absent element, and for a navigation, in ${browserType.name()}`,
      { timeout: 60 * 1000 },
      async () => {
        await usePageContext(browserType, async context => {
          // A paused clock stops the timers of the page, so the wait has to end without them
          await context.clock.install({ time: 0 })
          await context.clock.pauseAt(1000)
          const page = await openPage(context, 'text')
          await expect(
            waitPageStable(page, { stableTime: 100, timeout: 500 }),
          ).rejects.toThrow(
            new TimeoutError(
              '[test][waitPageStable] timed out after 500ms waiting for page to stabilize',
            ),
          )
          await expect(
            waitPageStable(page, {
              stableTime: 100,
              timeout: 10 * 1000,
              mutation: { childList: true, selector: '#absent' },
            }),
          ).rejects.toThrow('[test][waitPageStable] element not found: #absent')
          // An empty selector is an error, not the whole page
          await expect(
            waitPageStable(page, {
              stableTime: 100,
              timeout: 10 * 1000,
              mutation: { childList: true, selector: '' },
            }),
          ).rejects.toThrow('selector')
          await Promise.all([
            expect(
              waitPageStable(page, { stableTime: 100, timeout: 10 * 1000 }),
            ).rejects.toThrow('Execution context was destroyed'),
            page.goto(`${ORIGIN}/empty`),
          ])
        })
      },
    )
  }

  it(
    'leaves no observer in the page, also after its timeout',
    { timeout: 60 * 1000 },
    async () => {
      await usePageContext(chromium, async context => {
        const page = await openPage(context, 'text')
        await page.evaluate(countObservers)
        const options: ObserveOptions = {
          mutation: { childList: true, subtree: true },
          resource: { resource: true },
        }
        const timer = await page.evaluate(() =>
          window.setInterval(() => {
            document.body.append('x')
          }, 50),
        )
        expect(await isPageStable(page, options)).toBe(false)
        const body = page.locator('body')
        expect(await body.getAttribute('data-observers-count')).toBe('2')
        await page.evaluate(o => {
          clearInterval(o)
        }, timer)
        // The first wait still goes on in the page after its timeout. It ends before the second one, because the page
        // has not changed since the second one began
        expect(await isPageStable(page, options)).toBe(true)
        expect(await body.getAttribute('data-observers-count')).toBe('0')
      })
    },
  )

  it('errors of stableTime and timeout', { timeout: 60 * 1000 }, async () => {
    await usePageContext(chromium, async context => {
      const page = await openPage(context, 'text')
      async function testError(
        stableTime: number,
        timeout: number,
        message: string,
      ) {
        await expect(
          waitPageStable(page, { stableTime, timeout }),
        ).rejects.toThrow(new RangeError(message))
      }
      await testError(
        500,
        500,
        '[test][waitPageStable] stableTime (500) should be < timeout (500)',
      )
      await testError(
        NaN,
        500,
        '[test][waitPageStable] stableTime (NaN) should be < timeout (500)',
      )
      await testError(
        100,
        NaN,
        '[test][waitPageStable] stableTime (100) should be < timeout (NaN)',
      )
      await testError(
        100,
        Infinity,
        '[ClockTimeReal][setTimeout] timeout (Infinity) should be <= 2147483647',
      )
    })
  })

  /** Checks which sets of OPTIONS count a change that the page makes every 50 ms */
  async function testChange(
    context: BrowserContext,
    change: () => void,
    expected: string[],
  ) {
    const page = await openPage(context, 'text')
    // Without this, a change that throws, and so changes nothing, would pass a test that expects no counted change
    page.on('pageerror', error => {
      throw error
    })
    await page.evaluate(`setInterval(${change.toString()}, 50)`)
    const timeout = 30 * 1000
    const counting = new Set(Object.keys(OPTIONS))
    const errors: unknown[] = []
    counting.forEach(name => {
      waitPageStable(page, {
        stableTime: 1000,
        timeout,
        ...OPTIONS[name],
      }).then(
        () => counting.delete(name),
        (error: unknown) => errors.push(error),
      )
    })
    // This wait counts no change and begins last. The timers of a page end in the order of their time, so every other
    // wait that counts no change ends before it, however slow the page is
    await waitPageStable(page, { stableTime: 1500, timeout })
    // The waits that count the change still go on. They fail later, when the end of the test closes the page
    expect(errors).toEqual([])
    expect([...counting]).toEqual(expected)
  }

  /**
   * Runs startChange in the page, which stores the time of the last change of the page, such as its load, in
   * data-time-last-change of the body. Checks that a wait with options ends at least 2000 ms after this change, and
   * that a wait whose options count nothing ends earlier
   */
  async function testLastChange(
    context: BrowserContext,
    pageName: PageName,
    options: ObserveOptions,
    startChange: () => void,
  ) {
    const page = await openPage(context, pageName)
    const [timeStable, timeStableEmpty] = await Promise.all([
      getTimeStable(page, options),
      getTimeStable(page, { resource: {} }),
      page.evaluate(startChange),
    ])
    const timeLastChange = await page.evaluate(() =>
      Number(document.body.dataset.timeLastChange),
    )
    expect(timeStable).toBeGreaterThanOrEqual(timeLastChange + 2000)
    expect(timeStableEmpty).toBeLessThan(timeLastChange + 2000)
  }

  function appendTextLater() {
    setTimeout(() => {
      document.body.append('x')
      document.body.dataset.timeLastChange = String(performance.now())
    }, 1000)
  }
})

/** Runs func with a context that answers every request to ORIGIN */
async function usePageContext(
  browserType: BrowserType,
  func: (context: BrowserContext) => Promise<void>,
) {
  await useBrowser({ browserType })(async browser => {
    await useBrowserContext({ browser })(async context => {
      // Of the routes that match a request, the last one added answers it
      await context.route(`${ORIGIN}/**`, route => route.fulfill())
      for (const [name, body] of Object.entries(PAGES)) {
        await context.route(`${ORIGIN}/${name}`, route =>
          route.fulfill({ contentType: 'text/html', body }),
        )
      }
      await context.route(`${ORIGIN}/image.png`, async route => {
        await delay(1000)
        await route.fulfill()
      })
      await func(context)
    })
  })
}

async function openPage(context: BrowserContext, name: PageName) {
  const page = await context.newPage()
  // Does not wait for the load event, because the test of the slow image has to begin before it
  await page.goto(`${ORIGIN}/${name}`, { waitUntil: 'domcontentloaded' })
  return page
}

/** Gives the time of the page after a wait with stableTime 2000 */
async function getTimeStable(page: Page, options: ObserveOptions) {
  await waitPageStable(page, {
    stableTime: 2000,
    timeout: 10 * 1000,
    ...options,
  })
  return page.evaluate(() => performance.now())
}

/** Gives false when the changes of the page last until the timeout of the wait */
async function isPageStable(page: Page, options: ObserveOptions) {
  try {
    await waitPageStable(page, { stableTime: 500, timeout: 1500, ...options })
    return true
  } catch (error) {
    if (String(error).includes('timed out after 1500ms')) {
      return false
    }
    throw error
  }
}

/** Runs in the page, and keeps data-observers-count of the body equal to the number of active observers */
function countObservers() {
  const { dataset } = document.body
  dataset.observersCount = '0'

  function changeCount(change: number) {
    dataset.observersCount = String(Number(dataset.observersCount) + change)
  }

  window.MutationObserver = class extends MutationObserver {
    override observe(target: Node, options?: MutationObserverInit) {
      changeCount(1)
      super.observe(target, options)
    }

    override disconnect() {
      changeCount(-1)
      super.disconnect()
    }
  }

  window.PerformanceObserver = class extends PerformanceObserver {
    override observe(options?: PerformanceObserverInit) {
      changeCount(1)
      super.observe(options)
    }

    override disconnect() {
      changeCount(-1)
      super.disconnect()
    }
  }
}
