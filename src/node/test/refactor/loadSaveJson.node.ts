import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import * as fs from 'fs'
import { loadJson, saveJson } from './loadSaveJson'

const DIR_TMP = '-tmp/-test/loadSaveJson/' + process.pid

beforeEach(async () => {
  await fs.promises.rm(DIR_TMP, { recursive: true, force: true })
})

afterEach(async () => {
  await fs.promises.rm(DIR_TMP, { recursive: true, force: true })
})

describe('saveJson', () => {
  it('base', async () => {
    const filePath = DIR_TMP + '/a/b/file.json'
    await saveJson(filePath, { a: [1, null] })
    expect(JSON.parse(await fs.promises.readFile(filePath, 'utf-8'))).toEqual({
      a: [1, null],
    })
  })
})

describe('loadJson', () => {
  it('base', async () => {
    const filePath = DIR_TMP + '/file.json'
    await fs.promises.mkdir(DIR_TMP, { recursive: true })
    await fs.promises.writeFile(filePath, '{"a": [1, null]}')
    expect(await loadJson(filePath)).toEqual({ a: [1, null] })
    expect(await loadJson(DIR_TMP + '/missing.json')).toBe(null)
  })

  it('errors', async () => {
    // Node.js rejects every file operation on a path with a null byte
    await expect(loadJson(DIR_TMP + '/file\0.json')).rejects.toThrow(
      'null bytes',
    )
  })
})
