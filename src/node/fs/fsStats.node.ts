import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fs from 'fs'
import { pathToFileURL } from 'url'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'
import { fsStats, type FsStatsOptions } from './fsStats'

const DIR_TMP = `-tmp/-test/fsStats/${process.pid}`
const { lstat } = fs.promises

const KINDS = [
  'isFile',
  'isDirectory',
  'isSymbolicLink',
  'isBlockDevice',
  'isCharacterDevice',
  'isFIFO',
  'isSocket',
] as const
const NUMBERS = [
  'dev',
  'mode',
  'nlink',
  'uid',
  'gid',
  'rdev',
  'size',
  'blksize',
  'blocks',
  'atimeMs',
  'mtimeMs',
  'ctimeMs',
  'birthtimeMs',
] as const
const BIGINTS = ['ino', 'atimeNs', 'mtimeNs', 'ctimeNs', 'birthtimeNs'] as const

beforeEach(async () => {
  await fs.promises.rm(DIR_TMP, { recursive: true, force: true })
  await fs.promises.mkdir(DIR_TMP, { recursive: true })
})

afterEach(async () => {
  vi.restoreAllMocks()
  await fs.promises.rm(DIR_TMP, { recursive: true, force: true })
})

describe('fsStats', () => {
  // Checks every member against the member of the same name that Node.js gives
  async function test(path: fs.PathLike, options?: FsStatsOptions) {
    const stats = await fsStats(path, options)
    const expected = options?.followLinks
      ? await fs.promises.stat(path, { bigint: true })
      : await fs.promises.lstat(path, { bigint: true })
    for (const name of KINDS) {
      expect(stats[name], name).toBe(expected[name]())
    }
    for (const name of NUMBERS) {
      expect(stats[name], name).toBe(Number(expected[name]))
    }
    for (const name of BIGINTS) {
      expect(stats[name], name).toBe(expected[name])
    }
    return stats
  }

  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./fsStats.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(999)
  })

  it('base', async () => {
    const filePath = `${DIR_TMP}/file.txt`
    const linkPath = `${DIR_TMP}/link`
    await fs.promises.writeFile(filePath, 'xyz')
    await fs.promises.symlink('file.txt', linkPath, 'file')

    const file = await test(filePath)
    expect(file.isFile).toBe(true)
    expect(file.size).toBe(3)

    const dir = await test(DIR_TMP)
    expect(dir.isDirectory).toBe(true)

    const link = await test(linkPath)
    expect(link.isSymbolicLink).toBe(true)
    expect(link.ino).not.toBe(file.ino)

    const linkTarget = await test(linkPath, { followLinks: true })
    expect(linkTarget.isFile).toBe(true)
    expect(linkTarget.ino).toBe(file.ino)
  })

  it('takes a Buffer and a URL for the path', async () => {
    const { ino } = await fsStats(DIR_TMP)
    expect((await test(Buffer.from(DIR_TMP))).ino).toBe(ino)
    expect((await test(pathToFileURL(DIR_TMP))).ino).toBe(ino)
  })

  it('sets only the member for the kind of the entry to true, such as isFIFO for a FIFO', async () => {
    for (const kind of KINDS) {
      mockStats(stats => {
        for (const name of KINDS) {
          stats[name] = () => name === kind
        }
      })
      const stats = await fsStats(DIR_TMP)
      expect(KINDS.filter(o => stats[o])).toEqual([kind])
    }
  })

  it('rejects for a missing entry, also for the missing target of a link with followLinks', async () => {
    await expect(fsStats(`${DIR_TMP}/missing`)).rejects.toThrow('ENOENT')

    const linkPath = `${DIR_TMP}/link`
    await fs.promises.symlink('missing', linkPath, 'file')
    expect((await test(linkPath)).isSymbolicLink).toBe(true)
    await expect(fsStats(linkPath, { followLinks: true })).rejects.toThrow(
      'ENOENT',
    )
  })

  // Changes the stats that Node.js gives, because no entry that a test can create has such values
  function mockStats(change: (stats: fs.BigIntStats) => void) {
    vi.spyOn(fs.promises, 'lstat').mockImplementation(async path => {
      const stats = await lstat(path, { bigint: true })
      change(stats)
      return stats
    })
  }

  it('errors', async () => {
    const largest = BigInt(Number.MAX_SAFE_INTEGER)
    const tooLarge = largest + BigInt(1)
    for (const name of NUMBERS) {
      for (const value of [largest, -largest]) {
        mockStats(stats => {
          stats[name] = value
        })
        expect((await fsStats(DIR_TMP))[name]).toBe(Number(value))
      }
      for (const value of [tooLarge, -tooLarge]) {
        mockStats(stats => {
          stats[name] = value
        })
        for (const path of [DIR_TMP, Buffer.from(DIR_TMP)]) {
          await expect(fsStats(path)).rejects.toThrow(
            new Error(
              `[fsStats] ${name} (${value}) of path (${DIR_TMP}) lies outside the range in which a Number is exact`,
            ),
          )
        }
      }
    }
  })
})
