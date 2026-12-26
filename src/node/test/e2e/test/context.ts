import type { Browser, BrowserContext, BrowserContextOptions } from 'playwright'
import { setPlaywrightPriorityLow } from '../setPlaywrightPriorityLow'
import { delayOnErrorCall } from './delayOnError'

/**
 * Creates a context of the browser. In Windows, it also gives all running browsers of Playwright the low priority by
 * setPlaywrightPriorityLow, so that they slow down the other work on the computer less. This takes about half a second
 */
export async function contextCreate(
  browser: Browser,
  options?: null | BrowserContextOptions,
) {
  const context = await browser.newContext(options ?? undefined)
  // Keep this await, although it takes about half a second in Windows. With it, the first page of a new Chromium or
  // WebKit already loads at the low priority. A new Firefox needs the time to start. Without it, the close of the context
  // after a very short test threw an error of Firefox itself in 1 of 25 runs with Playwright 1.57
  await setPlaywrightPriorityLow()
  return context
}

/** Closes the context at once, also if a delay on error is set. After a failed test, call contextCloseOnError instead */
export async function contextClose(context: BrowserContext) {
  await context.close()
}

/**
 * Closes the context after a failed test. If a delay on error is set, it returns at once and closes the context after
 * the delay, so that a person can look at the page of the test until then. If the close fails, it logs the error of the
 * close and does not throw it, because this error would take the place of the error of the test
 * @see delayOnErrorCall
 */
export async function contextCloseOnError(context: BrowserContext) {
  const delayPromise = delayOnErrorCall()
  if (delayPromise) {
    void delayPromise.then(() => contextCloseWithoutThrow(context))
  } else {
    await contextCloseWithoutThrow(context)
  }
}

async function contextCloseWithoutThrow(context: BrowserContext) {
  try {
    await context.close()
  } catch (error) {
    // The close of the context also throws when the browser closes or dies at the same time. The context is closed then,
    // so this error needs no log. Chromium can report it by the text below, before it disconnects. The browser of a
    // context of Android or Electron is null, and the error of such a context is logged
    if (
      (context.browser()?.isConnected() ?? true) &&
      !String(error).includes('Failed to find context with id')
    ) {
      console.error(
        '[test][contextCloseOnError] the context did not close',
        error,
      )
    }
  }
}
