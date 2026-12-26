import type { CDPSession, Page } from 'playwright'
import type { PromiseLikeOrValue } from 'src/common/types/common'

// The value of Node.ELEMENT_NODE in browsers
const NODE_TYPE_ELEMENT = 1

/**
 * Opens a session of the Chrome DevTools Protocol for the page, with the domains DOM and CSS turned on. Only Chromium
 * has this protocol. End the session by destroyCDPSession
 */
export async function createCDPSession(page: Page): Promise<CDPSession> {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('DOM.enable')
  await cdp.send('CSS.enable')
  return cdp
}

/** Ends the session. The classes that forcePseudoClasses has forced in it are no longer forced then */
export async function destroyCDPSession(cdp: CDPSession): Promise<void> {
  await cdp.detach()
}

/** Calls func with a new session of createCDPSession, and ends the session when func ends */
export async function usingCDPSession<Result>(
  page: Page,
  func: (cdp: CDPSession) => PromiseLikeOrValue<Result>,
): Promise<Result> {
  const cdp = await createCDPSession(page)
  try {
    return await func(cdp)
  } finally {
    await destroyCDPSession(cdp)
  }
}

/**
 * Makes every element of the page match the given pseudo-classes, whatever the mouse and the focus do. The names have
 * no colon, such as `hover`. The elements in frames and shadow roots match too, but not those that the page creates
 * later. This lasts until the session ends or until the next call, whose classes take the place of the earlier ones. So
 * a call with an empty list ends it too. The session has to come from createCDPSession
 */
export async function forcePseudoClasses(
  cdp: CDPSession,
  pseudoClasses: string[],
): Promise<void> {
  // Takes back the classes of the call before. A new list alone does not always do that: DOM.getFlattenedDocument gives
  // every element a new id, and for a new id, Chromium takes an empty list for no change and keeps the computed styles
  await cdp.send('CSS.disable')
  await cdp.send('CSS.enable')

  // The protocol marks this command as deprecated in favor of DOMSnapshot.captureSnapshot, but the ids of that one do
  // not fit CSS.forcePseudoState. DOM.getDocument gives ids that fit, but in a tree with frames and shadow roots to
  // walk
  const { nodes } = await cdp.send('DOM.getFlattenedDocument', {
    depth: -1,
    pierce: true,
  })
  // Sent at once, the commands for 3004 elements took 0.9 to 1.1 s. One after another, they took 3.2 to 3.7 s (Chromium
  // of Playwright 1.57)
  await Promise.all(
    nodes
      .filter(o => o.nodeType === NODE_TYPE_ELEMENT)
      .map(o =>
        cdp.send('CSS.forcePseudoState', {
          nodeId: o.nodeId,
          forcedPseudoClasses: pseudoClasses,
        }),
      ),
  )
}
