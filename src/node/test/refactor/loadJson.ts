import * as fs from 'fs'

/**
 * Reads a JSON file and gives the value that it holds, or null if the file does not exist. Throws if the file cannot be
 * read for another reason, or if it holds no valid JSON
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- The type of JSON.parse, so that a caller can give the value its type without a cast
export async function loadJson(filePath: string): Promise<any> {
  try {
    return JSON.parse(await fs.promises.readFile(filePath, 'utf8'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null
    }
    throw error
  }
}
