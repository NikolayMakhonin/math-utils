import * as fs from 'fs'
import * as path from 'path'

const INDENT_SIZE = 4

/**
 * Writes the value into the file as JSON with line breaks and indents, so that people can compare two versions of the
 * file line by line. Creates the missing folders of the path, and overwrites a file that exists already.
 * Throws for a value that has no form in JSON, such as undefined
 */
export async function saveJson(
  filePath: string,
  value: unknown,
): Promise<void> {
  await fs.promises.mkdir(path.dirname(filePath), { recursive: true })
  await fs.promises.writeFile(
    filePath,
    JSON.stringify(value, null, INDENT_SIZE),
  )
}
