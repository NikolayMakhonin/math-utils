import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fs from 'fs'
import { fsStats } from './fsStats'

const DIR_TMP = '-tmp/-test/fsStats/' + process.pid

beforeEach(async () => {
  await fs.promises.rm(DIR_TMP, { recursive: true, force: true })
  await fs.promises.mkdir(DIR_TMP, { recursive: true })
})

afterEach(async () => {
  vi.restoreAllMocks()
  await fs.promises.rm(DIR_TMP, { recursive: true, force: true })
})

describe('fsStats', () => {
  it('base', async () => {
    await fs.promises.writeFile(DIR_TMP + '/file.txt', 'xyz')
    await fs.promises.symlink('file.txt', DIR_TMP + '/link', 'file')

    const file = await fsStats(DIR_TMP + '/file.txt')
    const fileBigint = await fs.promises.lstat(DIR_TMP + '/file.txt', {
      bigint: true,
    })
    expect(file.isFile).toBe(true)
    expect(file.isDirectory).toBe(false)
    expect(file.isSymbolicLink).toBe(false)
    expect(file.size).toBe(3)
    expect(file.ino).toBe(fileBigint.ino)
    expect(file.dev).toBe(Number(fileBigint.dev))
    expect(file.mtimeMs).toBe(Number(fileBigint.mtimeMs))
    expect(file.mtimeNs).toBe(fileBigint.mtimeNs)

    const dir = await fsStats(DIR_TMP)
    expect(dir.isDirectory).toBe(true)
    expect(dir.isFile).toBe(false)

    const link = await fsStats(DIR_TMP + '/link')
    expect(link.isSymbolicLink).toBe(true)
    expect(link.isFile).toBe(false)
    expect(link.ino).not.toBe(file.ino)

    const linkTarget = await fsStats(DIR_TMP + '/link', { followLinks: true })
    expect(linkTarget.isFile).toBe(true)
    expect(linkTarget.ino).toBe(file.ino)
  })

  it('errors', async () => {
    const lstat = fs.promises.lstat
    vi.spyOn(fs.promises, 'lstat').mockImplementation(async filePath => {
      const stat = await lstat(filePath, { bigint: true })
      stat.size = BigInt(Number.MAX_SAFE_INTEGER) + BigInt(1)
      return stat
    })
    await expect(fsStats(DIR_TMP)).rejects.toThrow(
      `[fsStats] size (9007199254740992) of path (${DIR_TMP}) lies outside the range in which a Number is exact`,
    )
  })
})
