import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { type Priority, priorityCompare, priorityCreate } from './Priority'

describe('Priority perf', () => {
  // A call lasts a few steps of the counter, so each measured function makes many calls
  const CALLS_COUNT = 100
  // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
  const create = priorityCreate
  const compare = priorityCompare

  it('comparisons, creations, and reads of branch', () => {
    // The compared priorities have the parts that walkPaths and PriorityQueue give them.
    // A folder four levels below the start of a walk: walkPaths gives it the priority of the walk, 0 by default,
    // and two parts for each level, 2 as the mark of a folder and the index of the folder
    const folderAbove = createPriority([0, 2, 5, 2, 1, 2, 8], null)
    const folder = createPriority([2, 4], folderAbove)
    // Folders of other walks, whose priorities differ from it at the third and at the first part
    const folderOfWalk = createPriority([0, 2, 6, 2, 1, 2, 8, 2, 4], null)
    const folderOfLaterWalk = createPriority([1, 2, 5, 2, 1, 2, 8, 2, 4], null)
    const items = createItems(folder, 0)
    const numbers = createNumbers(0)
    const created: Priority[] = []

    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        // Items of one folder, the most frequent comparison of a walk
        createRepeatedCompare(items, createItems(folder, 50)),
        createRepeatedCompare(items, createItems(folderAbove, 50)),
        createRepeatedCompare(items, createItems(folderOfWalk, 50)),
        createRepeatedCompare(items, createItems(folderOfLaterWalk, 50)),
        // Operations without a priority against items of a walk, and against each other
        createRepeatedCompare(numbers, items),
        createRepeatedCompare(numbers, createNumbers(50)),
        createRepeatedCompare(
          items,
          items.map(() => null),
        ),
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
    // Best cycles.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [3591 +/- 0, 15744 +/- 175, 10332 +/- 39, 10314 +/- 0, 20509 +/- 719, 2106 +/- 0, 18944 +/- 877, 1981 +/- 36,
    // 8321 +/- 399]
    // Best gc.allocatedBytes.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [0 +/- 0, 8000 +/- 0, 0 +/- 0, 0 +/- 0, 44000 +/- 0, 0 +/- 0, 48000 +/- 0, 4000 +/- 0, 22400 +/- 0]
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

  // Operations on the items of a folder: walkPaths adds 1 as the mark of the operation and the index of the item,
  // and PriorityQueue adds the number of the operation
  function createItems(folder: Priority | null, indexFrom: number) {
    return createIndexes(indexFrom).map((index, i) =>
      create(indexFrom + i, create(index, create(1, folder))),
    )
  }

  // Operations without a priority, which get only their number in PriorityQueue. The numbers start with 1
  function createNumbers(indexFrom: number) {
    return createIndexes(indexFrom).map(index => create(index + 1))
  }

  // All indexes in a mixed order, so that the results of the comparisons follow no simple pattern
  function createIndexes(indexFrom: number) {
    return Array.from(
      { length: CALLS_COUNT },
      (_, i) => (i * 37 + indexFrom) % CALLS_COUNT,
    )
  }
})
