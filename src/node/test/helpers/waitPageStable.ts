import { type Page } from 'playwright'
import { TimeoutError } from 'src/common/async/timeout/TimeoutError'
import { withTimeout } from 'src/common/async/timeout/withTimeout'

/** The options of a MutationObserver. At least one of childList, attributes, or characterData must be true */
export type WaitPageStableMutationOptions = {
  /** Count the childs that are added to the element or removed from it */
  childList?: null | boolean
  /** Count the changes of the attributes of the element */
  attributes?: null | boolean
  /**
   * Count the edits of text nodes in place, which needs subtree too, because a text node is a descendant.
   * An assignment to textContent replaces the text node, so it counts as childList
   */
  characterData?: null | boolean
  /** Count the same changes in all descendants of the element too */
  subtree?: null | boolean
  /** CSS selector of the element to observe. Default: the root element of the page */
  selector?: null | string
}

/** The types of entries that a PerformanceObserver observes */
export type WaitPageStableResourceOptions = {
  /** Count each resource (script, image, font, response of fetch, etc) when it has loaded, not while it loads */
  resource?: null | boolean
  /** Count the end of the load of the page */
  navigation?: null | boolean
  /** Count the first paint of the page and the first paint of its content, but no later repaint */
  paint?: null | boolean
  /** Count the tasks longer than 50 ms, during which the page cannot react. Only Chromium reports them */
  longTask?: null | boolean
}

export type WaitPageStableOptions = {
  /** Milliseconds without a change, counted by the clock of the page, which page.clock can pause and move */
  stableTime: number
  /**
   * Milliseconds of the whole wait, longer than stableTime, counted also while the page is busy or its clock is paused
   */
  timeout: number
  /** The changes of the DOM that count. Without it none counts */
  mutation?: null | WaitPageStableMutationOptions
  /** The events of the page beside its DOM that count, such as a loaded resource. Without it none counts */
  resource?: null | WaitPageStableResourceOptions
}

/**
 * Resolves once the page has shown no change for stableTime, and rejects with a TimeoutError when that has not happened
 * within timeout.
 * Only what mutation and resource turn on counts as a change, so without both it resolves after stableTime.
 * A change inside a frame of the page does not count, and a navigation to another document rejects the wait at once
 */
export async function waitPageStable(
  page: Page,
  { stableTime, timeout, mutation, resource }: WaitPageStableOptions,
): Promise<void> {
  // The timers of the page take NaN and a time above their limit for 0, so the wait would resolve at once.
  // The negation refuses NaN too, and withTimeout checks the limit of timeout
  if (!(stableTime < timeout)) {
    throw new RangeError(
      `[test][waitPageStable] stableTime (${stableTime}) should be < timeout (${timeout})`,
    )
  }
  try {
    // The timeout runs outside of the page, because page.clock and a busy page stop the timers of the page.
    // After it, the wait in the page goes on until the page has been stable for stableTime
    await withTimeout(
      () => page.evaluate(waitNoChanges, { stableTime, mutation, resource }),
      { timeout },
    )
  } catch (error) {
    if (error instanceof TimeoutError) {
      throw new TimeoutError(
        `[test][waitPageStable] timed out after ${timeout}ms waiting for page to stabilize`,
        { cause: error },
      )
    }
    throw error
  }
}

/**
 * Resolves in the page once its observers have reported no change for stableTime.
 * Playwright sends the source text of the function to the page, so it can use nothing that is declared outside of it
 */
function waitNoChanges({
  stableTime,
  mutation,
  resource,
}: Omit<WaitPageStableOptions, 'timeout'>): Promise<void> {
  return new Promise(resolve => {
    const mutationObserver = new MutationObserver(onChange)
    const performanceObserver = new PerformanceObserver(onChange)
    let stableTimer = setTimeout(onStable, stableTime)

    function onChange() {
      clearTimeout(stableTimer)
      stableTimer = setTimeout(onStable, stableTime)
    }

    function onStable() {
      mutationObserver.disconnect()
      performanceObserver.disconnect()
      resolve()
    }

    if (mutation != null) {
      const selector = mutation.selector ?? ':root'
      const target = document.querySelector(selector)
      if (target == null) {
        throw new Error(`[test][waitPageStable] element not found: ${selector}`)
      }
      mutationObserver.observe(target, {
        childList: !!mutation.childList,
        attributes: !!mutation.attributes,
        characterData: !!mutation.characterData,
        subtree: !!mutation.subtree,
      })
    }

    if (resource != null) {
      const entryTypes: string[] = []
      if (resource.resource) {
        entryTypes.push('resource')
      }
      if (resource.navigation) {
        entryTypes.push('navigation')
      }
      if (resource.paint) {
        entryTypes.push('paint')
      }
      if (resource.longTask) {
        entryTypes.push('longtask')
      }
      performanceObserver.observe({ entryTypes })
    }
  })
}
