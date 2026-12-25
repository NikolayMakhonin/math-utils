import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { setFuncName } from './setFuncName'

describe('setFuncName perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  // Each new function gets another name, as callers name the functions that they create
  const NAMES_COUNT = 16
  const NAMES = Array.from({ length: NAMES_COUNT }, (_, i) => `name${i}`)

  it('a new function with a name and without one', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = setFuncName
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        // The callers name a function that they have just created, and read its name
        () => {
          let length = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            length += target(() => i, NAMES[i % NAMES_COUNT]).name.length
          }
          return length
        },
        // The same without setFuncName, which shows how much of the time the creation of the functions takes
        () => {
          let length = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            length += (() => i).name.length
          }
          return length
        },
      ],
    })
    console.log(
      '[test][setFuncName] measured a new function with a name and without one' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [131242 +/- 6463, 5964 +/- 244]
    // gc.allocatedBytes.absoluteDiff: [35240 +/- 0, 9640 +/- 0]
  })
})
