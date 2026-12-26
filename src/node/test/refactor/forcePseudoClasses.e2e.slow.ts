import { chromium, type Page } from 'playwright'
import { describe, expect, it } from 'vitest'
import { useBrowser } from '../e2e/test/useBrowser'
import { forcePseudoClasses, usingCDPSession } from './forcePseudoClasses'

const BLACK = 'rgb(0, 0, 0)'
const RED = 'rgb(255, 0, 0)'
const GREEN = 'rgb(0, 128, 0)'

const HTML_ELEMENT = `<style>
  p { color: ${BLACK} }
  p:hover { color: ${RED} }
  p:focus { color: ${GREEN} }
</style><p></p>`

// The same element in the page, in a frame, and in a shadow root
const HTML_PAGE = `${HTML_ELEMENT}
  <iframe srcdoc="${HTML_ELEMENT}"></iframe>
  <div><template shadowrootmode="open">${HTML_ELEMENT}</template></div>`

/** The colors of the element in the page, in the frame, and in the shadow root */
async function getColors(page: Page): Promise<string[]> {
  return await page.evaluate(() =>
    [
      document,
      document.querySelector('iframe')!.contentDocument!,
      document.querySelector('div')!.shadowRoot!,
    ].map(o => getComputedStyle(o.querySelector('p')!).color),
  )
}

describe('forcePseudoClasses', () => {
  it(
    'forces the classes on every element until the next call or the end of the session',
    { timeout: 60_000 },
    async () => {
      await useBrowser({ browserType: chromium })(async browser => {
        const page = await browser.newPage()
        await page.setContent(HTML_PAGE)
        expect(await getColors(page)).toEqual([BLACK, BLACK, BLACK])

        await usingCDPSession(page, async cdp => {
          await forcePseudoClasses(cdp, ['hover'])
          expect(await getColors(page)).toEqual([RED, RED, RED])
          await forcePseudoClasses(cdp, ['focus'])
          expect(await getColors(page)).toEqual([GREEN, GREEN, GREEN])
          await forcePseudoClasses(cdp, [])
          expect(await getColors(page)).toEqual([BLACK, BLACK, BLACK])
          await forcePseudoClasses(cdp, ['hover'])
          expect(await getColors(page)).toEqual([RED, RED, RED])
        })
        expect(await getColors(page)).toEqual([BLACK, BLACK, BLACK])
      })
    },
  )
})
