import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { type Priority, priorityCompare, priorityCreate } from './Priority'

describe('Priority perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
  const create = priorityCreate
  const compare = priorityCompare

  it('comparisons, creations, and reads of branch', () => {
    // The compared priorities have the parts that walkPaths creates. The first part is the priority of the walk, 0 by
    // default. Every level of folders adds two parts: 2, which marks a folder, and the index of the folder
    const folderAbove = createPriority([0, 2, 5, 2, 1, 2, 8], null)
    const folder = createPriority([2, 4], folderAbove)
    // A folder of the same walk. Its priority differs from that of `folder` at the third part
    const folderOfWalk = createPriority([0, 2, 6, 2, 1, 2, 8, 2, 4], null)
    // A folder of a walk with the priority 1. Its priority differs from that of `folder` at the first part
    const folderOfLaterWalk = createPriority([1, 2, 5, 2, 1, 2, 8, 2, 4], null)
    const items = createItems(folder, 0)
    const nulls = items.map(() => null)
    const created: Priority[] = []

    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        // The items of `folder` against the items of each of the four folders
        createRepeatedCompare(items, createItems(folder, 50)),
        createRepeatedCompare(items, createItems(folderAbove, 50)),
        createRepeatedCompare(items, createItems(folderOfWalk, 50)),
        createRepeatedCompare(items, createItems(folderOfLaterWalk, 50)),
        // Priorities of one part
        createRepeatedCompare(
          createIndexes(0).map(index => create(index)),
          createIndexes(50).map(index => create(index)),
        ),
        // No priority against the priorities of the items of `folder`, and no priority against no priority
        createRepeatedCompare(nulls, items),
        createRepeatedCompare(nulls, nulls),
        () => {
          for (let i = 0; i < CALLS_COUNT; i++) {
            created[i] = create(i, folder)
          }
          return created
        },
        () => {
          let partsCount = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            partsCount += items[i].branch.length
          }
          return partsCount
        },
      ],
    })
    console.log(
      '[test][Priority] measured the comparisons, the creation, and the read of branch' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [2808 +/- 0, 14216 +/- 37, 9630 +/- 39, 9612 +/- 0, 2106 +/- 0, 17836 +/- 244, 1188 +/- 0,
    // 1582 +/- 1550, 7715 +/- 41]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 8000 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 44000 +/- 0, 0 +/- 0,
    // 4000 +/- 0, 22400 +/- 0]
  })

  function createRepeatedCompare(
    listA: (Priority | null)[],
    listB: (Priority | null)[],
  ) {
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        if (compare(listA[i], listB[i]) < 0) {
          count++
        }
      }
      return count
    }
  }

  function createPriority(parts: number[], parent: Priority | null) {
    return parts.reduce((priority, part) => create(part, priority), parent)
  }

  // The priorities with which walkPaths reads the stats of the items of a folder. To the priority of the folder it adds
  // two parts: 1, which marks such a read, and the index of the item
  function createItems(folder: Priority | null, indexFrom: number) {
    return createIndexes(indexFrom).map(index =>
      create(index, create(1, folder)),
    )
  }

  // All indexes in a mixed order, so that the results of the comparisons follow no simple pattern
  function createIndexes(indexFrom: number) {
    return Array.from(
      { length: CALLS_COUNT },
      (_, i) => (i * 37 + indexFrom) % CALLS_COUNT,
    )
  }
})
