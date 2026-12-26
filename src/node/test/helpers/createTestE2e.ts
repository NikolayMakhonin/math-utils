import {
  type Filters,
  testPage,
  useBrowserContext,
} from 'src/node/test/e2e/test'
import { type IPool } from 'src/common/async/pool/Pool'
import { poolRunWait } from 'src/common/async/pool/poolRunWait'
import { type Priority } from 'src/common/async/priority/Priority'
import {
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
} from 'playwright'
import {
  AbortControllerFast,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'
import {
  createTestVariants,
  type TestVariantsSetArgs,
  type ArgsWithSeed,
} from '@flemist/test-variants'
import { setPlaywrightPriorityLow } from 'src/node/test/e2e/setPlaywrightPriorityLow'
import { Obj } from 'src/common/types'
import type { PromiseLikeOrValue } from 'src/common/types/common'

export type TestE2eArgs = {
  browser: Browser
  contextOptions: BrowserContextOptions
  /** just test name for logs */
  name: string
  url: string
  /** error filters */
  filters?: null | Filters
  pool: IPool
  priority?: null | Priority
}
export type TestE2eFunc<Args = never> = (
  args: TestE2eArgs & Args,
  abortSignal?: null | IAbortSignalFast,
) => Promise<void>
export type TestE2ePageArgs<Args extends Obj> = {
  browser: Browser
  context: BrowserContext
  contextOptions: BrowserContextOptions
  page: Page
  url: string
  /** error filters */
  filters?: null | Filters
  /** check http and js errors */
  checkErrors: () => Promise<void>
  abortSignal: IAbortSignalFast
  /** custom test args */
  args: ArgsWithSeed<Args>
}
export type TestE2ePageFunc<Args extends Obj = never> = (
  args: TestE2ePageArgs<Args>,
) => PromiseLikeOrValue<void>

let countCompleted = 0
export function createTestE2e<Args extends Obj>(
  testPageFunc: TestE2ePageFunc<Args>,
): TestE2eFunc<Args> {
  return async function testE2e(
    {
      browser,
      contextOptions,
      name,
      url,
      pool,
      priority,
      filters,
      ...args
    }: TestE2eArgs & Args,
    abortSignal?: null | IAbortSignalFast,
  ) {
    // A call without a signal gets one that never aborts,
    // because the code below subscribes to the signal and checks it
    const abortSignalCall = abortSignal ?? new AbortControllerFast().signal

    try {
      await poolRunWait({
        pool: pool,
        count: 1,
        priority: priority,
        abortSignal: abortSignalCall,
        func: async ({ abortSignal }) => {
          abortSignal!.throwIfAborted()

          await useBrowserContext({
            browser: browser,
            options: contextOptions,
          })(async context => {
            abortSignal!.throwIfAborted()

            const page = await context.newPage()
            const browserName = browser.browserType().name()
            // Firefox gives the process of a new page the normal priority, while Chromium and WebKit give it their own
            // low one. The call takes about half a second in Windows, so the tests in these two go without it
            if (browserName === 'firefox') {
              await setPlaywrightPriorityLow()
            }

            // The closes that an abort starts to stop the test.
            // The end of the test awaits them,
            // so that a failed close fails the test instead of going unhandled
            const closes: Promise<void>[] = []
            const unsubscribe = abortSignal!.subscribe(() => {
              if (!page.isClosed()) {
                closes.push(
                  page.close({ runBeforeUnload: false }),
                  context.close(),
                )
              }
            })

            try {
              console.log(
                `[test][createTestE2e] START ${name} (${browserName}): ${url}`,
              )
              await testPage({
                browser,
                context,
                contextOptions,
                page,
                abortSignal,
                filters: filters,
                func: async ({
                  browser,
                  context,
                  contextOptions,
                  page,
                  filters,
                  checkErrors,
                  abortSignal,
                }) => {
                  await testPageFunc({
                    browser,
                    context,
                    contextOptions,
                    page,
                    url,
                    filters,
                    checkErrors,
                    abortSignal,
                    args: args as any,
                  })
                },
              })
              console.log(
                `[test][createTestE2e] END [${countCompleted++}] ${name} (${browserName}): ${url}`,
              )
            } catch (error: any) {
              // An AbortError without an abort of the signal is a failure of the test, such as a timeout of withTimeout
              if (abortSignal!.aborted) {
                console.log(
                  `[test][createTestE2e] ABORTED ${name} (${browserName}): ${url}`,
                )
                return
              }
              console.log(
                `[test][createTestE2e] ERROR ${name} (${browserName}): ${url}`,
              )
              throw error
            } finally {
              // A subscription left on the signal would keep the page and the context
              // in memory as long as the signal lives.
              // The caller can also abort the signal after a failure,
              // while the page of the failed test should stay open for the delay on error
              unsubscribe()
              await Promise.all(closes)
            }
          })
        },
      })
    } catch (error: any) {
      // An abort before the start of the test function gives its reason here
      if (abortSignalCall.aborted && error === abortSignalCall.reason) {
        return
      }
      throw error
    }
  }
}

export function createTestE2eVariants<Args extends Obj = never>(
  func: TestE2ePageFunc<Args>,
): TestVariantsSetArgs<TestE2eArgs & Args> {
  const testE2e = createTestE2e(func)
  return createTestVariants<TestE2eArgs & Args>(
    async (args, { abortSignal }) => {
      // When the error of a variant ends the run, the run aborts this signal,
      // which stops the variants beside it
      return await testE2e(args, abortSignal)
    },
  )
}
