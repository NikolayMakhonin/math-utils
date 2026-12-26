import type { CDPSession, Page } from 'playwright'
import { delay } from 'src/common/async/wait/delay'
import { loadJson } from './loadJson'
import { saveJson } from './saveJson'
import { DIFF_NEW, DIFF_OLD, getObjectsDiff } from './getObjectsDiff'
import * as fs from 'fs'
import { getAllElements } from './getAllElements'
import {
  createCDPSession,
  destroyCDPSession,
  forcePseudoClasses,
} from './forcePseudoClasses'
import { getElementsStyleDiff } from './getElementsStyleDiff'
import type {
  PagesElementsChangesTest,
  TPseudoStateConfig,
  TElement,
  TGetAllElementsFilters,
  TPagesElements,
} from './types'
import { getNormalizedObject } from 'src/common/object/getNormalizedObject'
import { isPlainObject } from 'src/common/object/isPlainObject'
import { setOwnProperty } from 'src/common/object/setOwnProperty'

export type ObjectTransform = (
  value: any,
  keyOrIndex: string | number | null | undefined,
  parent: any | null | undefined,
  transform: ObjectTransform,
) => any

export const objectTransform: ObjectTransform = (
  obj,
  keyOrIndex,
  parent,
  transform,
) => {
  const result = transform(obj, keyOrIndex, parent, transform)
  if (result == null) {
    return result
  }
  if (Array.isArray(result)) {
    return result.map((item, index, parent) =>
      objectTransform(item, index, parent, transform),
    )
  }
  if (isPlainObject(result)) {
    const newObj = {} as any
    for (const key in result) {
      if (Object.prototype.hasOwnProperty.call(result, key)) {
        setOwnProperty(
          newObj,
          key,
          objectTransform(result[key], key, result, transform),
        )
      }
    }
    return newObj
  }
  return result
}

function applyExcludeFiltersToElement(
  element: TElement,
  filters: TGetAllElementsFilters,
) {
  if (element.attrs && (filters.excludeAttrs || filters.excludeIds)) {
    if (filters.excludeAttrs) {
      for (let i = 0, len = filters.excludeAttrs.length; i < len; i++) {
        delete element.attrs[filters.excludeAttrs[i]]
      }
    }
    if (
      filters.excludeIds &&
      element.attrs.id != null &&
      filters.excludeIds.test(element.attrs.id)
    ) {
      delete element.attrs.id
    }
    // The snapshots that end compares hold no null values,
    // because end passes them through getNormalizedObject.
    // getObjectsDiff takes a missing key for undefined, never for null.
    if (Object.keys(element.attrs).length === 0) {
      element.attrs = undefined
    }
  }
  if (element.classes && filters.excludeClasses) {
    element.classes = element.classes.filter(
      o => !filters.excludeClasses!.test(o),
    )
  }
  if (element.style && filters.excludeStyles) {
    for (const pseudo of ['_', 'before', 'after'] as const) {
      const styleObj = element.style[pseudo]
      if (styleObj) {
        for (let i = 0, len = filters.excludeStyles.length; i < len; i++) {
          delete styleObj[filters.excludeStyles[i]]
        }
      }
    }
  }
  if (element.childs) {
    for (let i = 0, len = element.childs.length; i < len; i++) {
      applyExcludeFiltersToElement(element.childs[i], filters)
    }
  }
}

function applyExcludeFiltersToPages(
  pages: any,
  filters: TGetAllElementsFilters,
) {
  for (const testId in pages) {
    if (!Object.prototype.hasOwnProperty.call(pages, testId)) continue
    const urls = pages[testId]
    for (const url in urls) {
      if (!Object.prototype.hasOwnProperty.call(urls, url)) continue
      const states = urls[url]
      for (const stateId in states) {
        if (!Object.prototype.hasOwnProperty.call(states, stateId)) continue
        applyExcludeFiltersToElement(states[stateId], filters)
      }
    }
  }
}

/**
 * A snapshot test of pages, like `toMatchSnapshot` of Vitest,
 * whose snapshots hold the elements of pages
 * with their attributes, classes, and computed styles.
 * `handlePage` takes a snapshot of a page for each of `pseudoStates`,
 * or one when `pseudoStates` is not set.
 * A repeated call for the same test, url, and state keeps exclusively the parts
 * of each snapshot that every call saw alike, for every pseudo-state.
 * `end` compares the snapshots with the expected result in `expectedResultFile`.
 * Without that file, `end` writes the snapshots there.
 * When the snapshots differ, `end` writes them to `actualResultFile` and throws.
 * When they match, `end` deletes `actualResultFile`.
 * After each comparison, `end` writes the differences to `diffResultFile`,
 * an empty object when there are none.
 * `init` opens `about:blank` in its page,
 * and `handlePage` adds a style that stops animations and transitions to its page.
 * `init` must run before `handlePage` and `end`, because it loads the expected result.
 * Without it, `end` takes the expected result for missing and overwrites it.
 */
export function createPagesElementsChangesTest({
  actualResultFile,
  expectedResultFile,
  diffResultFile,
  filters,
  transform,
  pseudoStates,
}: {
  actualResultFile: string
  expectedResultFile: string
  diffResultFile?: null | string
  filters?: null | TGetAllElementsFilters
  transform?: null | ObjectTransform
  pseudoStates?: null | TPseudoStateConfig[]
}): PagesElementsChangesTest {
  let prevPages: any
  let defaultStyle: TElement['style']

  let pages: TPagesElements = {}
  // The full snapshot of every state of every page, which a repeated call of handlePage
  // intersects, while pages holds the difference from the base for each later state
  let pagesFull: TPagesElements = {}

  return {
    async init(page: Page) {
      prevPages = await loadJson(expectedResultFile)
      if (transform) {
        prevPages = objectTransform(prevPages, null, null, transform)
      }
      if (prevPages && filters) {
        applyExcludeFiltersToPages(prevPages, filters)
      }
      await page.goto('about:blank')
      const defaultElement = await page.evaluate(getAllElements, { filters })
      defaultStyle = defaultElement.style
    },
    async handlePage({ page, testId, url, stateId, filters: filtersPage }) {
      const _pages = getPageStates(pages, testId, url.href)
      const _pagesFull = getPageStates(pagesFull, testId, url.href)

      await page.addStyleTag({
        content:
          '*, *::before, *::after { animation-name: none!important; transition-duration: 0s !important; }',
      })

      const _pseudoStates = pseudoStates ?? [{ states: [] as string[] }]
      let cdp: CDPSession | null = null
      let baseElement: TElement | undefined

      try {
        for (let i = 0; i < _pseudoStates.length; i++) {
          const pseudoState = _pseudoStates[i]
          const pseudoStateId =
            pseudoState.states.length > 0
              ? stateId + ':' + pseudoState.states.join(':')
              : stateId

          let forcePseudoClassesTime: number | null = null
          if (pseudoState.states.length > 0) {
            if (!cdp) {
              cdp = await createCDPSession(page)
            }
            const timeStart = performance.now()
            await forcePseudoClasses(cdp, pseudoState.states)
            forcePseudoClassesTime = performance.now() - timeStart
          } else if (cdp) {
            // Forcing an empty list leaves the styles of the pseudo-classes
            // forced before, as measured in Chromium of Playwright 1.57.
            // The end of the CDP session clears them.
            await destroyCDPSession(cdp)
            cdp = null
          }

          if (pseudoState.delay) {
            await delay(pseudoState.delay)
          }

          const timeStart = performance.now()
          const stateElement = await page.evaluate(getAllElements, {
            filters: filtersPage || filters,
            defaultStyle,
            shouldEqualResult: _pagesFull[pseudoStateId],
          })
          const getAllElementsTime = performance.now() - timeStart
          // A repeated call keeps only what equals the full snapshot of its own state,
          // while _pages holds the difference from the base for each later state
          _pagesFull[pseudoStateId] = stateElement

          console.log(
            `[test][createPagesElementsChangesTest][handlePage] snapshot of state (${pseudoStateId}) taken` +
              (forcePseudoClassesTime != null
                ? `; forcePseudoClasses: ${forcePseudoClassesTime.toFixed(0)} ms`
                : '') +
              `; getAllElements: ${getAllElementsTime.toFixed(0)} ms`,
          )

          if (!baseElement) {
            baseElement = stateElement
            _pages[pseudoStateId] = stateElement
          } else {
            const diff = getElementsStyleDiff(baseElement, stateElement)
            if (diff) {
              _pages[pseudoStateId] = diff
            } else {
              // A repeated call can leave no difference of a part that an earlier call
              // stored, when the calls saw that part differently
              delete _pages[pseudoStateId]
            }
          }
        }
      } finally {
        if (cdp) {
          await destroyCDPSession(cdp)
        }
      }
    },
    async end({ checkExistUrlsOnly }: { checkExistUrlsOnly: boolean }) {
      // The full snapshots serve exclusively repeated calls of handlePage
      pagesFull = {}
      // Equal snapshots should give equal files, in whatever order handlePage took them
      pages = getNormalizedObject(pages, { sortKeys: true })

      if (transform) {
        pages = objectTransform(pages, null, null, transform)
      }

      if (prevPages) {
        let _prevPages
        let _pages
        if (!checkExistUrlsOnly) {
          _prevPages = prevPages
          _pages = pages
        } else {
          _prevPages = {}
          _pages = {}
          for (const id in prevPages) {
            if (
              Object.prototype.hasOwnProperty.call(prevPages, id) &&
              Object.prototype.hasOwnProperty.call(pages, id)
            ) {
              _prevPages[id] = {}
              _pages[id] = {}
              for (const url in prevPages[id]) {
                if (
                  Object.prototype.hasOwnProperty.call(prevPages[id], url) &&
                  Object.prototype.hasOwnProperty.call(pages[id], url)
                ) {
                  _prevPages[id][url] = prevPages[id][url]
                  _pages[id][url] = pages[id][url]
                }
              }
            }
          }
        }

        const diff = getObjectsDiff(
          _prevPages,
          _pages,
          (valueOld, valueNew, diffs) => {
            // The selector is no data to compare.
            // It holds the classes and the id of every ancestor,
            // so a changed class would change the selectors of all descendants.
            if (diffs.selector) {
              delete diffs.selector
              if (Object.keys(diffs).length === 0) {
                return null
              }
            }
            // When the only change of an element is one child,
            // the diff of the child replaces the diff of the element.
            // Without the replacement, a change deep in the page
            // nests one level of diff per ancestor.
            // The selector of the child names the path to it.
            if (
              diffs.childs &&
              diffs.childs.length === 1 &&
              Object.keys(diffs).length === 1
            ) {
              return diffs.childs[0]
            }
            // The diff gets the selector of its element,
            // so that the report names the element.
            // The selector of the new snapshot is taken when it exists,
            // because DevTools finds the element on the current page by it.
            if (valueNew && valueNew.selector) {
              if (diffs[DIFF_NEW]) {
                diffs[DIFF_NEW] = valueNew.selector
              } else {
                diffs = { selector: valueNew.selector, ...diffs }
              }
            } else if (valueOld && valueOld.selector) {
              if (diffs[DIFF_OLD]) {
                diffs[DIFF_OLD] = valueOld.selector
              } else {
                diffs = { selector: valueOld.selector, ...diffs }
              }
            }
            return diffs
          },
        )
        if (diffResultFile) {
          await saveJson(diffResultFile, diff || {})
        }
        if (diff) {
          await saveJson(actualResultFile, pages)
          console.error(
            `[test][createPagesElementsChangesTest][end] the pages differ from the expected result` +
              `; expectedResultFile: ${expectedResultFile}; actualResultFile: ${actualResultFile}` +
              `\ndiff:\n${JSON.stringify(diff, null, 4).substring(0, 5000)}\n`,
          )
          throw new Error(
            `[test][createPagesElementsChangesTest][end] the pages differ from the expected result (${expectedResultFile})`,
          )
        } else {
          await fs.promises.rm(actualResultFile, { force: true })
        }
      } else {
        await saveJson(expectedResultFile, pages)
      }

      return pages
    },
  }
}

/** The snapshots of the states of the page at url in the test, created empty when missing */
function getPageStates(
  pages: TPagesElements,
  testId: string,
  url: string,
): TPagesElements[string][string] {
  let tests = pages[testId]
  if (!tests) {
    tests = {}
    pages[testId] = tests
  }
  let states = tests[url]
  if (!states) {
    states = {}
    tests[url] = states
  }
  return states
}
