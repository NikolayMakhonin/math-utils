import { type IPool } from 'src/common/async/pool/Pool'
import { poolRunWait } from 'src/common/async/pool/poolRunWait'
import {
  type Priority,
  priorityCreate,
} from 'src/common/async/priority/Priority'
import type { IAbortSignalFast } from '@flemist/abort-controller-fast'
import * as fs from 'fs'
import { combineAbortSignals } from 'src/common/async/abort/combineAbortSignals'
import { useAbortController } from 'src/common/async/abort/useAbortController'
import type { PromiseLikeOrValue } from 'src/common/types/common'
import * as path from 'path'
import { getFileId, pathResolve } from './helpers'
import { poolFs } from 'src/node/fs/pools'
import { fsStats, type FsStats } from 'src/node/fs/fsStats'
import { type MatchPath } from 'src/node/fs/glob/createMatchPath'

// TODO: write doc comments
type WalkPathOptionsCommon = {
  /**
   * The files and folders to walk, resolved against the current folder
   * and taken as they are, without globs.
   * One that does not exist rejects the walk with its ENOENT,
   * unless handleError returns true for that error
   */
  paths: string[]
  /**
   * Follows symbolic links: the walk reads the final target of a link,
   * also a folder with everything inside it, under the path of the link.
   * handlePath gets the path of the link once, with the stat of the link
   * and the totals of its target, which the walk counts once.
   * Without walkLinks, a link counts as an entry of its own
   */
  walkLinks?: null | boolean
  abortSignal?: null | IAbortSignalFast
  pool?: null | IPool
  priority?: null | Priority
  log?: null | WalkPathLogOptions
  handlePath?: null | WalkPathHandlePath
  handleError?: null | WalkPathHandleError
  /**
   * Gets the absolute path of each item, and whether the item is a folder,
   * before the walk reads the item, except a given path,
   * whose stat the walk reads first to learn whether it is a folder.
   * With true the walk includes the item, and with false it skips the item
   * with everything inside it.
   * With null it includes a folder, or a link that the walk follows,
   * exclusively when it holds an included item, and skips any other item.
   * The items inside a folder get results of their own.
   * Without matchPath the walk includes every item
   */
  matchPath?: null | MatchPath
}

/** @internal */
type WalkPathPrivate = WalkPathOptionsCommon & {
  level?: null | number
  walkedIds?: null | Set<string>
  /**
   * For each item of paths, whether it is a folder, as the read of their folder gives it.
   * The given paths have none, so the walk reads their stat before it matches them
   */
  pathsIsDirectory?: null | boolean[]
}

// TODO: write doc comments
export type WalkPathOptions = WalkPathOptionsCommon

/** @returns true if the error is handled */
export type WalkPathHandleError = (
  err: any,
) => PromiseLikeOrValue<boolean | null | undefined | void>

// TODO: write doc comments
export type WalkPathStat = {
  totalSize: number
  countFiles: number
  countDirs: number
  countLinks: number
  maxFileDateModified: number
}

// TODO: write doc comments
export type WalkPathHandlePathArg = {
  level: number
  path: string
  stat: FsStats
  itemStat: WalkPathStat
  /**
   * The totals of the items of the same folder counted so far,
   * or of the given paths at level 0
   */
  totalStat: WalkPathStat
  abortSignal: IAbortSignalFast
}

/**
 * Called for each item that the walk includes,
 * for a folder after the items inside it, so that itemStat holds their totals.
 * @returns true to count the item in the totals of the walk, false to leave it out.
 * A result of false cannot skip the items inside a folder,
 * because they are handled before it.
 * The option matchPath can skip a folder with everything inside it
 */
export type WalkPathHandlePath = (
  arg: WalkPathHandlePathArg,
) => PromiseLikeOrValue<boolean>

// TODO: write doc comments
export type WalkPathLogOptions = {
  /** Don't log paths deeper than this level */
  maxNestedLevel?: null | number
  /** Don't log paths with total size less than this size */
  minTotalContentSize?: null | number
  handleLog?: null | WalkPathLogFunc
}

// TODO: write doc comments
export type WalkPathLogFunc = (message: string) => PromiseLikeOrValue<void>

// TODO: write doc comments
function addStats(totalStat: WalkPathStat, itemStat: WalkPathStat) {
  totalStat.totalSize += itemStat.totalSize
  totalStat.maxFileDateModified = Math.max(
    totalStat.maxFileDateModified,
    itemStat.maxFileDateModified,
  )
  totalStat.countFiles += itemStat.countFiles
  totalStat.countDirs += itemStat.countDirs
  totalStat.countLinks += itemStat.countLinks
}

// TODO: write doc comments
export const walkPathHandleErrorDefault: WalkPathHandleError =
  function walkPathHandleErrorDefault(err: any) {
    if (err.code === 'ENOENT') {
      return true
    }
    return false
  }

/** @internal */
function _walkPaths(options: WalkPathPrivate): Promise<WalkPathStat> {
  const items = options.paths
  if (!items || items.length === 0) {
    return Promise.resolve({
      totalSize: 0,
      maxFileDateModified: 0,
      countFiles: 0,
      countDirs: 0,
      countLinks: 0,
    })
  }
  const level = options.level ?? 0
  const walkedIds = options.walkedIds ?? new Set<string>()
  const abortSignal = options.abortSignal
  const pool = options.pool ?? poolFs
  const handleError = options.handleError
  const priority = options.priority ?? priorityCreate(0)
  const walkLinks = options.walkLinks ?? false
  const logOptions = options.log
  const handlePath = options.handlePath
  const matchPath = options.matchPath

  async function _handleError(err: any, isGivenPath?: null | boolean) {
    if (handleError) {
      if (await handleError(err)) {
        return undefined
      }
    }
    // A given path that does not exist is a mistake of the caller,
    // while an item can disappear from a folder during the walk
    if (!isGivenPath && walkPathHandleErrorDefault(err)) {
      return undefined
    }
    throw err
  }

  function canLog(itemSize: number) {
    if (!logOptions) {
      return false
    }
    if (
      logOptions.minTotalContentSize != null &&
      itemSize < logOptions.minTotalContentSize
    ) {
      return false
    }
    if (
      logOptions.maxNestedLevel != null &&
      level > logOptions.maxNestedLevel
    ) {
      return false
    }
    return true
  }

  return useAbortController(async _abortSignal => {
    const abortSignalCombined = combineAbortSignals(abortSignal, _abortSignal)

    const totalStat: WalkPathStat = {
      totalSize: 0,
      maxFileDateModified: 0,
      countFiles: 0,
      countDirs: 0,
      countLinks: 0,
    }

    async function logItem(itemPath: string, itemStat: WalkPathStat) {
      if (canLog(itemStat.totalSize)) {
        // size to string with spaces between thousands
        const sizeStr = itemStat.totalSize
          .toLocaleString('en-US')
          .replace(/,/g, ' ')
          .padStart(19)
        const message = `${sizeStr}: ${itemPath}`
        if (logOptions?.handleLog) {
          await logOptions.handleLog(message)
        } else {
          console.log(message)
        }
      }
    }

    async function _handlePath(
      itemPath: string,
      stat: FsStats,
      itemStat: WalkPathStat,
      priority: Priority | null,
    ): Promise<boolean> {
      if (!handlePath) {
        return true
      }
      return await poolRunWait({
        pool,
        func: async () => {
          try {
            return await handlePath({
              level,
              path: itemPath,
              stat,
              itemStat,
              totalStat: totalStat,
              abortSignal: abortSignalCombined,
            })
          } catch (err) {
            await _handleError(err)
            return false
          }
        },
        count: 1,
        priority,
        abortSignal: abortSignalCombined,
      })
    }

    async function processItem(
      /** Original or Symbolic link resolved path */
      resolvedItemPath: string,
      index: number,
      matchResult: boolean | null | undefined,
      /** Original item path before resolving symbolic links */
      originalItemPath?: null | string,
    ): Promise<WalkPathStat | null> {
      // Only the branch of a followed link passes originalItemPath, the path of the link
      const isLinkTarget = originalItemPath != null
      // An item of paths, as opposed to an item inside a folder or the target of a link
      const isGivenPath = level === 0 && !originalItemPath
      if (!originalItemPath) {
        originalItemPath = resolvedItemPath
      }

      const stat = await poolRunWait({
        pool,
        func: () =>
          fsStats(resolvedItemPath).catch(err =>
            _handleError(err, isGivenPath),
          ),
        count: 1,
        priority: priorityCreate(index, priorityCreate(1, priority)),
        abortSignal: abortSignalCombined,
      })

      if (!stat) {
        return null
      }

      if (isGivenPath) {
        matchResult = matchPath
          ? matchPath(originalItemPath, stat.isDirectory)
          : true
        if (matchResult === false) {
          return null
        }
      }

      if (!matchResult && stat.isFile) {
        return null
      }

      // Check if the file has been walked already
      const itemId = getFileId(stat)
      if (walkedIds.has(itemId)) {
        return null
      }
      walkedIds.add(itemId)

      let itemStat: WalkPathStat = {
        totalSize: stat.isDirectory ? 0 : stat.size,
        maxFileDateModified: stat.isDirectory ? 0 : stat.mtimeMs,
        countFiles: 0,
        countDirs: 0,
        countLinks: 0,
      }

      const _priority = priorityCreate(
        index,
        priorityCreate(stat.isDirectory ? 2 : 3, priority),
      )

      if (stat.isSymbolicLink) {
        if (walkLinks) {
          // A followed link counts the totals of its target in place of its own size.
          // It counts nothing else when the walk cannot reach the target
          // or has counted the target already
          itemStat = {
            totalSize: 0,
            maxFileDateModified: 0,
            countFiles: 0,
            countDirs: 0,
            countLinks: 0,
          }
          // realpath follows a chain of links and resolves a relative target
          // against the real folder of each link, as the file system does
          const linkTarget = await poolRunWait({
            pool,
            func: () =>
              fs.promises.realpath(resolvedItemPath).catch(_handleError),
            count: 1,
            priority: _priority,
            abortSignal: abortSignalCombined,
          })

          if (linkTarget) {
            const linkedItemStat = await processItem(
              linkTarget,
              index,
              matchResult,
              originalItemPath,
            )
            if (linkedItemStat) {
              itemStat = linkedItemStat
            }
          }
        }

        if (
          matchResult ||
          itemStat.countFiles + itemStat.countDirs + itemStat.countLinks >= 1
        ) {
          itemStat.countLinks += 1
          const shouldInclude = await _handlePath(
            originalItemPath,
            stat,
            itemStat,
            _priority,
          )
          if (shouldInclude) {
            addStats(totalStat, itemStat)
            await logItem(originalItemPath, itemStat)
          }
        }

        return itemStat
      } else if (stat.isDirectory) {
        // Get items from the directory, with the kinds that matchPath needs
        const dirEntries = await poolRunWait({
          pool,
          func: () =>
            fs.promises
              .readdir(resolvedItemPath, { withFileTypes: true })
              .catch(_handleError),
          count: 1,
          // The pool starts the smallest priority first, and all other operations
          // of this level have 1, 2, or 3 in place of this 4. So the pool takes
          // the read of a folder only when none of them waits. This way the walk
          // handles the items that it has found before it finds more of them, and
          // fewer operations wait in the pool
          priority: priorityCreate(4, priority),
          abortSignal: abortSignalCombined,
        })

        if (dirEntries) {
          const dirItems: string[] = []
          const dirItemsIsDirectory: boolean[] = []
          for (let i = 0, len = dirEntries.length; i < len; i++) {
            dirItems.push(path.join(originalItemPath, dirEntries[i].name))
            dirItemsIsDirectory.push(dirEntries[i].isDirectory())
          }
          itemStat = await _walkPaths({
            ...options,
            paths: dirItems,
            pathsIsDirectory: dirItemsIsDirectory,
            abortSignal: abortSignalCombined,
            priority: _priority,
            level: level + 1,
            walkedIds,
          })
        }
      }

      if (
        matchResult ||
        itemStat.countFiles + itemStat.countDirs + itemStat.countLinks >= 1
      ) {
        if (stat.isDirectory) {
          itemStat.countDirs += 1
        } else if (stat.isFile) {
          itemStat.countFiles += 1
        }
        // The link that leads here passes these totals to handlePath
        // with its own stat, and counts them once
        if (isLinkTarget) {
          return itemStat
        }
        const shouldInclude = await _handlePath(
          originalItemPath,
          stat,
          itemStat,
          _priority,
        )
        if (shouldInclude) {
          addStats(totalStat, itemStat)
          await logItem(originalItemPath, itemStat)
        }
      }

      return itemStat
    }

    const pathsIsDirectory = options.pathsIsDirectory
    const promises: Promise<WalkPathStat | null>[] = []
    for (let i = 0, len = items.length; i < len; i++) {
      const itemPath = pathResolve(items[i])
      // A given path has no known kind yet, so processItem matches it after its stat
      if (!pathsIsDirectory) {
        promises.push(processItem(itemPath, i, null))
        continue
      }
      const matchResult = matchPath
        ? matchPath(itemPath, pathsIsDirectory[i])
        : true
      if (matchResult === false) {
        continue
      }
      promises.push(processItem(itemPath, i, matchResult))
    }

    await Promise.all(promises)

    return totalStat
  })
}

// TODO: write doc comments
export function walkPaths(options: WalkPathOptions): Promise<WalkPathStat> {
  return _walkPaths(options)
}
