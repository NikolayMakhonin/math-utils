import * as path from 'path'
import type { Page } from 'playwright'

/**
 * Gives the first lines for the text of an error: the browser and the url of the page, and the file of its code.
 * The line of the file looks like a line of a stack trace, so that an IDE shows it as a link
 */
export function getErrorPrefix({
  page,
  pageFilePath,
}: {
  page: Page
  pageFilePath?: null | string
}): string {
  const browserName = page.context().browser()?.browserType().name()
  const prefix = `Error in (${browserName}) ${page.url()}\n`
  return pageFilePath
    ? `${prefix}    at _ (${path.resolve(pageFilePath)}:0:0)\n`
    : prefix
}
