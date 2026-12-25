import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as fs from 'fs'
import * as path from 'path'
import { walkPaths } from './walkPaths'
import { Pool } from 'src/common/async/pool/Pool'
import { createMatchPath } from 'src/node/fs/glob/createMatchPath'

const DIR_TMP = '-tmp/-test/walkPaths/' + process.pid

beforeEach(async () => {
  await fs.promises.rm(DIR_TMP, { recursive: true, force: true })
  await fs.promises.mkdir(DIR_TMP, { recursive: true })
})

afterEach(async () => {
  vi.restoreAllMocks()
  await fs.promises.rm(DIR_TMP, { recursive: true, force: true })
})

describe('walkPaths', () => {
  it('follows a chain of relative links and counts its target once, under the path of the first link with its stat', async () => {
    await fs.promises.mkdir(DIR_TMP + '/a')
    await fs.promises.mkdir(DIR_TMP + '/b')
    await fs.promises.writeFile(DIR_TMP + '/b/target.txt', 'xyz')
    await fs.promises.symlink('target.txt', DIR_TMP + '/b/l2', 'file')
    await fs.promises.symlink('../b/l2', DIR_TMP + '/a/l1', 'file')

    const calls: unknown[] = []
    const result = await walkPaths({
      paths: [DIR_TMP + '/a'],
      walkLinks: true,
      handlePath: ({ path: itemPath, stat, itemStat }) => {
        calls.push([
          itemPath,
          stat.isSymbolicLink,
          itemStat.totalSize,
          itemStat.countFiles,
          itemStat.countLinks,
        ])
        return true
      },
    })
    expect(calls).toEqual([
      [path.resolve(DIR_TMP + '/a/l1'), true, 3, 1, 1],
      [path.resolve(DIR_TMP + '/a'), false, 3, 1, 1],
    ])
    expect(result).toMatchObject({
      totalSize: 3,
      countFiles: 1,
      countDirs: 1,
      countLinks: 1,
    })
  })

  it('a link to a file that the walk counts anyway adds only its countLinks', async () => {
    await fs.promises.writeFile(DIR_TMP + '/file.txt', 'xyz')
    await fs.promises.symlink('file.txt', DIR_TMP + '/link', 'file')
    const result = await walkPaths({ paths: [DIR_TMP], walkLinks: true })
    expect(result).toMatchObject({
      totalSize: 3,
      countFiles: 1,
      countDirs: 1,
      countLinks: 1,
    })
  })

  it('a glob for folders excludes a folder and keeps a file of the same name', async () => {
    await fs.promises.mkdir(DIR_TMP + '/out/build', { recursive: true })
    await fs.promises.writeFile(DIR_TMP + '/out/build/x.txt', 'x')
    await fs.promises.mkdir(DIR_TMP + '/tools')
    await fs.promises.writeFile(DIR_TMP + '/tools/build', 'xyz')
    const result = await walkPaths({
      paths: [DIR_TMP],
      matchPath: createMatchPath({ globs: ['**', '!**/build/'] }),
    })
    expect(result).toMatchObject({
      totalSize: 3,
      countFiles: 1,
      countDirs: 3,
    })
  })

  it('handles the files of the folders that it has read before it reads more folders', async () => {
    for (const dir of ['a', 'b', 'c']) {
      await fs.promises.mkdir(path.join(DIR_TMP, dir))
      await fs.promises.writeFile(path.join(DIR_TMP, dir, 'file.txt'), '')
    }
    const readdir = vi.spyOn(fs.promises, 'readdir')
    const foldersReadCounts: number[] = []
    await walkPaths({
      paths: [DIR_TMP],
      pool: new Pool(1),
      handlePath: ({ stat }) => {
        if (stat.isFile) {
          foldersReadCounts.push(readdir.mock.calls.length)
        }
        return true
      },
    })
    // Each number tells how many folders the walk had read when it handled a file. It handles the files of a and b
    // before it reads c. It reads b before it handles the file of a, because the pool chooses its next operation while
    // it still reads a, and only the reads of b and c wait at that moment
    expect(foldersReadCounts).toEqual([3, 3, 4])
  })

  it('a handleLog that rejects rejects the walk', async () => {
    await fs.promises.writeFile(DIR_TMP + '/file.txt', 'x')
    const error = new Error('log error')
    await expect(
      walkPaths({
        paths: [DIR_TMP],
        log: { handleLog: () => Promise.reject(error) },
      }),
    ).rejects.toBe(error)
  })

  it('a folder whose read fails with a handled error adds no size of its own', async () => {
    await fs.promises.mkdir(DIR_TMP + '/dir')
    const dirPath = path.resolve(DIR_TMP + '/dir')
    // A folder entry has the size 4096 on most file systems of Linux and 0 on NTFS
    const lstat = fs.promises.lstat
    vi.spyOn(fs.promises, 'lstat').mockImplementation(async filePath => {
      const stat = await lstat(filePath, { bigint: true })
      if (filePath === dirPath) {
        stat.size = BigInt(4096)
      }
      return stat
    })
    const error: NodeJS.ErrnoException = new Error('[test] access denied')
    error.code = 'EACCES'
    vi.spyOn(fs.promises, 'readdir').mockRejectedValue(error)
    const result = await walkPaths({
      paths: [dirPath],
      handleError: err => err.code === 'EACCES',
    })
    expect(result.countDirs).toBe(1)
    expect(result.totalSize).toBe(0)
  })

  it('rejects for a given path that does not exist, unless handleError handles it', async () => {
    const missingPath = DIR_TMP + '/missing'
    await expect(walkPaths({ paths: [missingPath] })).rejects.toMatchObject({
      code: 'ENOENT',
    })
    const result = await walkPaths({
      paths: [missingPath],
      handleError: err => err.code === 'ENOENT',
    })
    expect(result.countFiles + result.countDirs + result.countLinks).toBe(0)
  })
})
