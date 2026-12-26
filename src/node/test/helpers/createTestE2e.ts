import type { Browser, BrowserContext, BrowserContextOptions } from 'playwright'
import type { IAbortSignalFast } from '@flemist/abort-controller-fast'
import type { ArgsWithSeed } from '@flemist/test-variants'
import type { IPool } from 'src/common/async/pool/Pool'
import { poolRunWait } from 'src/common/async/pool/poolRunWait'
import type { Priority } from 'src/common/async/priority/Priority'
import type { Obj, PromiseLikeOrValue } from 'src/common/types/common'
import { setPlaywrightPriorityLow } from '../e2e/setPlaywrightPriorityLow'
import type { Filters } from '../e2e/test/initPage'
import {
  testPage,
  type TestPageArgs,
  type TestPageFuncArgs,
} from '../e2e/test/testPage'
import { useBrowserContext } from '../e2e/test/useBrowserContext'

export type TestE2eArgs = {
  browser: Browser
  /** The options of the context that the test gets for itself */
  contextOptions: BrowserContextOptions
  /** Names the test in the logs */
  name: string
  /** The page to test. The function of the test has to open it itself */
  url: string
  /** Tells which errors of the page fail the test. Without it, all of them do */
  filters?: null | Filters
  /** Each test holds one slot of the pool while it runs */
  pool: IPool
  /** The place of the test in the queue of the pool */
  priority?: null | Priority
}

export type TestE2eFunc<Args extends Obj = object> = (
  args: TestE2eArgs & Args,
  abortSignal?: null | IAbortSignalFast,
) => Promise<void>

export type TestE2ePageArgs<Args extends Obj = object> = TestPageFuncArgs & {
  url: string
  /** The arguments of the test that are not in TestE2eArgs */
  args: ArgsWithSeed<Args>
}

export type TestE2ePageFunc<Args extends Obj = object> = (
  args: TestE2ePageArgs<Args>,
) => PromiseLikeOrValue<void>

/**
 * Gives a function that runs a test of a page. Each call waits for a slot of the pool, creates a context with one page
 * in the browser, and calls testPageFunc through testPage, so that errors of the page fail the test too. Args are the
 * arguments that the test needs besides TestE2eArgs.
 * If abortSignal aborts, the context closes, which ends the waits of testPageFunc, and the call resolves
 */
export function createTestE2e<Args extends Obj>(
  testPageFunc: TestE2ePageFunc<Args>,
): TestE2eFunc<Args> {
  return async function testE2e(
    { browser, contextOptions, name, url, pool, priority, filters, ...args },
    abortSignal,
  ) {
    try {
      await poolRunWait({
        pool,
        count: 1,
        priority,
        abortSignal,
        func: () =>
          useBrowserContext({ browser, options: contextOptions })(context =>
            testNewPage({
              browser,
              context,
              contextOptions,
              abortSignal,
              filters,
              name,
              url,
              func: pageArgs =>
                testPageFunc({
                  ...pageArgs,
                  url,
                  // TypeScript does not see that the rest of the arguments is Args
                  args: args as unknown as ArgsWithSeed<Args>,
                }),
            }),
          ),
      })
    } catch (error) {
      // The signal has aborted while the test waited for the pool
      if (abortSignal?.aborted && error === abortSignal.reason) {
        return
      }
      throw error
    }
  }
}

let countCompleted = 0

/**
 * Like testPage, but creates the page in the context, and logs the start and the end of the test. If abortSignal aborts,
 * the test ends without an error
 */
async function testNewPage({
  name,
  url,
  ...args
}: Omit<TestPageArgs, 'page'> & { name: string; url: string }): Promise<void> {
  const { browser, context, abortSignal } = args
  const browserName = browser.browserType().name()

  function log(event: string) {
    console.log(
      `[test][createTestE2e] ${event} ${name} (${browserName}): ${url}`,
    )
  }

  const closeOnAbortEnd = closeOnAbort(context, abortSignal)
  try {
    log('START')
    const page = await context.newPage()
    // Firefox gives the process of a new page the normal priority, while Chromium and WebKit give it their own low one.
    // The call takes about half a second in Windows, so the tests in these two go without it
    if (browserName === 'firefox') {
      await setPlaywrightPriorityLow()
    }
    await testPage({ ...args, page })
    countCompleted++
    log(`END [${countCompleted}]`)
  } catch (error) {
    // Only the signal tells an abort from a failure, because an operation of the test can throw an AbortError too
    if (abortSignal?.aborted) {
      log('ABORTED')
      return
    }
    log('ERROR')
    throw error
  } finally {
    await closeOnAbortEnd()
  }
}

/**
 * Closes the context when the signal aborts. This closes all pages of the test, which ends its waits.
 * Gives a function to call at the end of the test. After it, an abort does not close the context any more. If a close
 * has failed before, the function throws its error
 */
function closeOnAbort(
  context: BrowserContext,
  abortSignal?: null | IAbortSignalFast,
): () => Promise<void> {
  let closing: Promise<void> | undefined
  const unsubscribe = abortSignal?.subscribe(() => {
    closing = context.close()
    closing.catch(() => {
      // The end of the test throws this error. Without a handler, Node.js would report it as unhandled before
    })
  })
  return async () => {
    // The page of a failed test stays open for the delay on error, also if the signal aborts then
    unsubscribe?.()
    await closing
  }
}
