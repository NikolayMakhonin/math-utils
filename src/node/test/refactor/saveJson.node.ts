import * as fs from 'fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { saveJson } from './saveJson'

const DIR_TMP = `-tmp/-test/saveJson/${process.pid}`
const FILE_PATH = `${DIR_TMP}/a/b/file.json`

async function deleteDirTmp() {
  await fs.promises.rm(DIR_TMP, { recursive: true, force: true })
}

describe('saveJson', () => {
  beforeEach(deleteDirTmp)
  afterEach(deleteDirTmp)

  it('base', async () => {
    // The folders of the path do not exist yet
    await saveJson(FILE_PATH, { a: [1, null] })
    expect(await fs.promises.readFile(FILE_PATH, 'utf8')).toBe(
      '{\n    "a": [\n        1,\n        null\n    ]\n}',
    )

    // The file exists already, and its text is longer than the new one
    await saveJson(FILE_PATH, 1)
    expect(await fs.promises.readFile(FILE_PATH, 'utf8')).toBe('1')
  })

  it('errors', async () => {
    await expect(saveJson(FILE_PATH, undefined)).rejects.toThrow(TypeError)
  })
})
