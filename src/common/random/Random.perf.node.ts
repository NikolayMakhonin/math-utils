import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { getRandomFunc, getRandomSeed, Random } from './Random'

describe('Random perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  // Seeds from the whole range of getRandomSeed, the same ones in every run
  const rndSeeds = new Random(0)
  const SEEDS = Array.from({ length: CALLS_COUNT }, () => rndSeeds.nextSeed())

  it('numbers, seeds, and creations', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const RandomClass = Random
    const createRandom = getRandomFunc
    const createSeed = getRandomSeed
    const rnd = new Random(SEEDS[0])
    const rndWithoutSeed = new Random()
    const random = getRandomFunc(SEEDS[0])
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += rnd.next()
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += rndWithoutSeed.next()
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += random()
          }
          return sum
        },
        () => {
          let hash = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            hash ^= rnd.nextSeed()
          }
          return hash
        },
        () => {
          let hash = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            hash ^= createSeed()
          }
          return hash
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += new RandomClass(SEEDS[i]).next()
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += createRandom(SEEDS[i])()
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += createRandom()()
          }
          return sum
        },
        () => {
          // Creates the parent anew, so that every run of this function works with the same seeds
          const parent = new RandomClass(SEEDS[0])
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += parent.nextRandom().next()
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += rnd.clone().next()
          }
          return sum
        },
      ],
    })
    console.log(
      '[test][Random] measured the numbers, the seeds, and the creations' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [1486 +/- 1, 1993 +/- 36, 1486 +/- 1, 1512 +/- 0, 1902 +/- 73, 1525 +/- 109, 3199 +/- 168,
    // 1831 +/- 36, 2384 +/- 52, 1795 +/- 90]
    // gc.allocatedBytes.absoluteDiff: [16 +/- 0, 1616 +/- 0, 16 +/- 0, 0 +/- 0, 1600 +/- 0, 4912 +/- 0, 14512 +/- 0,
    // 1616 +/- 0, 888 +/- 0, 4016 +/- 0]
  })
})
