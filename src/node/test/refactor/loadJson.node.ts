import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fs from 'fs'
import { loadJson } from './loadJson'

const DIR_TMP = `-tmp/-test/loadJson/${process.pid}`

describe('loadJson', () => {
  beforeEach(async () => {
    await fs.promises.rm(DIR_TMP, { recursive: true, force: true })
    await fs.promises.mkdir(DIR_TMP, { recursive: true })
  })

  afterEach(async () => {
    await fs.promises.rm(DIR_TMP, { recursive: true, force: true })
  })

  it('base', async () => {
    const filePath = `${DIR_TMP}/file.json`
    await fs.promises.writeFile(filePath, '{"a": [1, null]}')
    expect(await loadJson(filePath)).toEqual({ a: [1, null] })
    expect(await loadJson(`${DIR_TMP}/missing.json`)).toBeNull()
  })

  it('errors', async () => {
    // Node.js rejects every file operation on a path with a null byte
    await expect(loadJson(`${DIR_TMP}/file\0.json`)).rejects.toThrow(
      'null bytes',
    )

    const filePath = `${DIR_TMP}/invalid.json`
    await fs.promises.writeFile(filePath, '{"a": 1')
    await expect(loadJson(filePath)).rejects.toThrow(SyntaxError)
  })
})
