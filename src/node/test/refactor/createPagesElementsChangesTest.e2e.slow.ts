import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fs from 'fs'
import {
  chromium,
  firefox,
  webkit,
  type BrowserType,
  type Page,
} from 'playwright'
import { useBrowser } from '../e2e/test/useBrowser'
import { useBrowserContext } from '../e2e/test/useBrowserContext'
import { createPagesElementsChangesTest } from './createPagesElementsChangesTest'
import type {
  PagesElementsChangesTest,
  TElement,
  TGetAllElementsFilters,
} from './types'

const DIR_TMP = '-tmp/-test/createPagesElementsChangesTest/' + process.pid
const FILE_ACTUAL = DIR_TMP + '/actual.json'
const FILE_EXPECTED = DIR_TMP + '/expected.json'
const URL_PAGE = new URL('http://localhost/page')
const HTML_HOVER =
  '<style>div { color: rgb(0, 0, 255) } div:hover { color: rgb(255, 0, 0) }</style>' +
  '<div></div>'

beforeEach(async () => {
  await fs.promises.rm(DIR_TMP, { recursive: true, force: true })
})

afterEach(async () => {
  await fs.promises.rm(DIR_TMP, { recursive: true, force: true })
})

function usePage(
  browserType: BrowserType,
  func: (page: Page) => Promise<void>,
): Promise<void> {
  return useBrowser({ browserType })(browser =>
    useBrowserContext({ browser })(async context => {
      await func(await context.newPage())
    }),
  )
}

/**
 * Passes the page of the html through init, handlePage, and end of the test,
 * and returns the snapshots of the states of the page that end returns
 */
async function snapshotPage(
  page: Page,
  test: PagesElementsChangesTest,
  html: string,
  filtersPage?: null | TGetAllElementsFilters,
): Promise<{ [stateId: string]: TElement }> {
  await test.init(page)
  await page.setContent(html)
  await test.handlePage({
    page,
    testId: 'test',
    url: URL_PAGE,
    stateId: 'state',
    filters: filtersPage,
  })
  const pages = await test.end({ checkExistUrlsOnly: false })
  return pages.test[URL_PAGE.href]
}

function bodyChild(root: TElement, index: number): TElement {
  return root.childs![1].childs![index]
}

describe('createPagesElementsChangesTest', () => {
  it(
    'handlePage applies the filters of its call',
    { timeout: 60 * 1000 },
    async () => {
      await usePage(chromium, async page => {
        const test = createPagesElementsChangesTest({
          actualResultFile: FILE_ACTUAL,
          expectedResultFile: FILE_EXPECTED,
        })
        const states = await snapshotPage(
          page,
          test,
          '<div data-x="1" data-y="2"></div>',
          { excludeAttrs: ['data-x'] },
        )
        expect(bodyChild(states.state, 0).attrs).toEqual({ 'data-y': '2' })
      })
    },
  )

  it(
    'excludeIds leaves out the id attributes that it matches, also from the expected result',
    { timeout: 60 * 1000 },
    async () => {
      await usePage(chromium, async page => {
        const html = '<div id="gen-1"></div><div id="keep"></div>'
        // The first test writes the expected result, which holds both ids
        await snapshotPage(
          page,
          createPagesElementsChangesTest({
            actualResultFile: FILE_ACTUAL,
            expectedResultFile: FILE_EXPECTED,
          }),
          html,
        )
        const states = await snapshotPage(
          page,
          createPagesElementsChangesTest({
            actualResultFile: FILE_ACTUAL,
            expectedResultFile: FILE_EXPECTED,
            filters: { excludeIds: /^gen-/ },
          }),
          html,
        )
        expect(bodyChild(states.state, 0).attrs).toBeUndefined()
        expect(bodyChild(states.state, 1).attrs).toEqual({ id: 'keep' })
      })
    },
  )

  it(
    'excludeAttrs leaves out attributes from the expected result also when an element loses all of them',
    { timeout: 60 * 1000 },
    async () => {
      await usePage(chromium, async page => {
        const html = '<div data-x="1"></div>'
        // The first test writes the expected result, which holds the attribute
        await snapshotPage(
          page,
          createPagesElementsChangesTest({
            actualResultFile: FILE_ACTUAL,
            expectedResultFile: FILE_EXPECTED,
          }),
          html,
        )
        const states = await snapshotPage(
          page,
          createPagesElementsChangesTest({
            actualResultFile: FILE_ACTUAL,
            expectedResultFile: FILE_EXPECTED,
            filters: { excludeAttrs: ['data-x'] },
          }),
          html,
        )
        expect(bodyChild(states.state, 0).attrs).toBeUndefined()
      })
    },
  )

  it(
    'getAllElements reads the styles of ::before and ::after',
    { timeout: 60 * 1000 },
    async () => {
      const browserTypes = [chromium, firefox, webkit]
      const colors: { [browserName: string]: string[] } = {}
      for (let i = 0; i < browserTypes.length; i++) {
        const browserType = browserTypes[i]
        await usePage(browserType, async page => {
          const states = await snapshotPage(
            page,
            createPagesElementsChangesTest({
              actualResultFile: FILE_ACTUAL,
              // Each browser computes other styles, so each needs its own expected result
              expectedResultFile: `${DIR_TMP}/expected-${browserType.name()}.json`,
            }),
            '<style>div::before { content: "a"; color: rgb(255, 0, 0) }' +
              ' div::after { content: "b"; color: rgb(0, 128, 0) }</style>' +
              '<div></div>',
          )
          const style = bodyChild(states.state, 0).style!
          colors[browserType.name()] = [style.before.color, style.after.color]
        })
      }
      expect(colors).toEqual({
        chromium: ['rgb(255, 0, 0)', 'rgb(0, 128, 0)'],
        firefox: ['rgb(255, 0, 0)', 'rgb(0, 128, 0)'],
        webkit: ['rgb(255, 0, 0)', 'rgb(0, 128, 0)'],
      })
    },
  )

  it(
    'a state without pseudo-classes after a state with them is read without them',
    { timeout: 60 * 1000 },
    async () => {
      await usePage(chromium, async page => {
        const states = await snapshotPage(
          page,
          createPagesElementsChangesTest({
            actualResultFile: FILE_ACTUAL,
            expectedResultFile: FILE_EXPECTED,
            pseudoStates: [{ states: ['hover'] }, { states: [] }],
          }),
          HTML_HOVER,
        )
        expect(bodyChild(states['state:hover'], 0).style!._.color).toBe(
          'rgb(255, 0, 0)',
        )
        // Each state after the first one holds its differences from the first one
        expect(states.state).toBeDefined()
        expect(bodyChild(states.state, 0).style!._.color).toBe('rgb(0, 0, 255)')
      })
    },
  )

  it(
    'handlePage leaves no pseudo-class of its states forced on the page',
    { timeout: 60 * 1000 },
    async () => {
      await usePage(chromium, async page => {
        await snapshotPage(
          page,
          createPagesElementsChangesTest({
            actualResultFile: FILE_ACTUAL,
            expectedResultFile: FILE_EXPECTED,
            pseudoStates: [{ states: [] }, { states: ['hover'] }],
          }),
          HTML_HOVER,
        )
        const color = await page.evaluate(
          () => getComputedStyle(document.querySelector('div')!).color,
        )
        expect(color).toBe('rgb(0, 0, 255)')
      })
    },
  )

  it(
    'a repeated call of handlePage gives the snapshots of one call, also for a state with pseudo-classes',
    { timeout: 60 * 1000 },
    async () => {
      await usePage(chromium, async page => {
        function createTest() {
          return createPagesElementsChangesTest({
            actualResultFile: FILE_ACTUAL,
            expectedResultFile: FILE_EXPECTED,
            pseudoStates: [{ states: [] }, { states: ['hover'] }],
          })
        }
        // The end of this test writes its snapshots as the expected result
        const statesOnce = await snapshotPage(page, createTest(), HTML_HOVER)

        const test = createTest()
        await test.init(page)
        await page.setContent(HTML_HOVER)
        const args = { page, testId: 'test', url: URL_PAGE, stateId: 'state' }
        await test.handlePage(args)
        await test.handlePage(args)
        // end throws when the snapshots differ from the expected result
        const pages = await test.end({ checkExistUrlsOnly: false })
        expect(pages.test[URL_PAGE.href]).toEqual(statesOnce)
      })
    },
  )

  it(
    'end writes the same file for the same snapshots, whatever the order in which handlePage took them',
    { timeout: 60 * 1000 },
    async () => {
      await usePage(chromium, async page => {
        async function getFileText(stateIds: string[]) {
          // A file of its own for each order, because end writes the snapshots only when the file is missing
          const expectedResultFile = `${DIR_TMP}/expected-${stateIds.join('-')}.json`
          const test = createPagesElementsChangesTest({
            actualResultFile: FILE_ACTUAL,
            expectedResultFile,
          })
          await test.init(page)
          for (let i = 0; i < stateIds.length; i++) {
            // Loaded anew, because handlePage adds a style to the page, which the next snapshot would hold
            await page.setContent('<div></div>')
            await test.handlePage({
              page,
              testId: 'test',
              url: URL_PAGE,
              stateId: stateIds[i],
            })
          }
          await test.end({ checkExistUrlsOnly: false })
          return await fs.promises.readFile(expectedResultFile, 'utf-8')
        }

        const text = await getFileText(['a', 'b'])
        expect(await getFileText(['b', 'a'])).toBe(text)
      })
    },
  )

  it(
    'end reports the changes of an element together with the change of its one changed child',
    { timeout: 60 * 1000 },
    async () => {
      await usePage(chromium, async page => {
        await snapshotPage(
          page,
          createPagesElementsChangesTest({
            actualResultFile: FILE_ACTUAL,
            expectedResultFile: FILE_EXPECTED,
          }),
          '<div></div>',
        )
        const diffResultFile = DIR_TMP + '/diff.json'
        await expect(
          snapshotPage(
            page,
            createPagesElementsChangesTest({
              actualResultFile: FILE_ACTUAL,
              expectedResultFile: FILE_EXPECTED,
              diffResultFile,
            }),
            '<body data-x="1"><div class="x"></div></body>',
          ),
        ).rejects.toThrow()
        const diff = JSON.parse(
          await fs.promises.readFile(diffResultFile, 'utf-8'),
        )
        const diffState = diff.test[URL_PAGE.href].state
        expect(diffState.selector).toBe('html > body')
        expect(diffState.attrs).toEqual({ '+': { 'data-x': '1' } })
      })
    },
  )

  it(
    'end rejects when it cannot remove the actual result for a reason other than its absence',
    { timeout: 60 * 1000 },
    async () => {
      await usePage(chromium, async page => {
        await snapshotPage(
          page,
          createPagesElementsChangesTest({
            actualResultFile: FILE_ACTUAL,
            expectedResultFile: FILE_EXPECTED,
          }),
          '<div></div>',
        )
        // Node.js rejects every file operation on a path with a null byte
        await expect(
          snapshotPage(
            page,
            createPagesElementsChangesTest({
              actualResultFile: DIR_TMP + '/actual\0.json',
              expectedResultFile: FILE_EXPECTED,
            }),
            '<div></div>',
          ),
        ).rejects.toThrow('null bytes')
      })
    },
  )
})
