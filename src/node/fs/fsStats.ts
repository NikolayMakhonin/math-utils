import * as fs from 'fs'

/**
 * Like fs.Stats, but the inode number and the times in nanoseconds are bigints, because a Number would round them, and
 * the kinds of an entry are booleans instead of methods
 */
export type FsStats = {
  isFile: boolean
  isDirectory: boolean
  isSymbolicLink: boolean
  isBlockDevice: boolean
  isCharacterDevice: boolean
  isFIFO: boolean
  isSocket: boolean
  /** The number of the device that holds the entry. Only dev and ino together tell entries apart */
  dev: number
  /** The inode number, unique among the entries of one device */
  ino: bigint
  mode: number
  nlink: number
  uid: number
  gid: number
  rdev: number
  size: number
  blksize: number
  blocks: number
  /** The four times in whole milliseconds since 1970, without the fraction that fs.Stats gives */
  atimeMs: number
  mtimeMs: number
  ctimeMs: number
  birthtimeMs: number
  /** The same four times in nanoseconds */
  atimeNs: bigint
  mtimeNs: bigint
  ctimeNs: bigint
  birthtimeNs: bigint
}

export type FsStatsOptions = {
  /**
   * For a symbolic link, gives the stats of the entry that the link points to, as fs.stat does. Without this option, it
   * gives the stats of the link itself, as fs.lstat does
   */
  followLinks?: null | boolean
}

/**
 * Like fs.promises.lstat, or fs.promises.stat with followLinks, but gives FsStats. Rejects when a value is too large
 * for the exact Number that FsStats holds
 */
export async function fsStats(
  path: fs.PathLike,
  options?: null | FsStatsOptions,
): Promise<FsStats> {
  const stats = options?.followLinks
    ? await fs.promises.stat(path, { bigint: true })
    : await fs.promises.lstat(path, { bigint: true })
  return {
    isFile: stats.isFile(),
    isDirectory: stats.isDirectory(),
    isSymbolicLink: stats.isSymbolicLink(),
    isBlockDevice: stats.isBlockDevice(),
    isCharacterDevice: stats.isCharacterDevice(),
    isFIFO: stats.isFIFO(),
    isSocket: stats.isSocket(),
    dev: toNumberExact(stats.dev, 'dev', path),
    ino: stats.ino,
    mode: toNumberExact(stats.mode, 'mode', path),
    nlink: toNumberExact(stats.nlink, 'nlink', path),
    uid: toNumberExact(stats.uid, 'uid', path),
    gid: toNumberExact(stats.gid, 'gid', path),
    rdev: toNumberExact(stats.rdev, 'rdev', path),
    size: toNumberExact(stats.size, 'size', path),
    blksize: toNumberExact(stats.blksize, 'blksize', path),
    blocks: toNumberExact(stats.blocks, 'blocks', path),
    atimeMs: toNumberExact(stats.atimeMs, 'atimeMs', path),
    mtimeMs: toNumberExact(stats.mtimeMs, 'mtimeMs', path),
    ctimeMs: toNumberExact(stats.ctimeMs, 'ctimeMs', path),
    birthtimeMs: toNumberExact(stats.birthtimeMs, 'birthtimeMs', path),
    atimeNs: stats.atimeNs,
    mtimeNs: stats.mtimeNs,
    ctimeNs: stats.ctimeNs,
    birthtimeNs: stats.birthtimeNs,
  }
}

function toNumberExact(value: bigint, name: string, path: fs.PathLike): number {
  const result = Number(value)
  if (!Number.isSafeInteger(result)) {
    throw new Error(
      `[fsStats] ${name} (${value}) of path (${String(path)}) lies outside the range in which a Number is exact`,
    )
  }
  return result
}
