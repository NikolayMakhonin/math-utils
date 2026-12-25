import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import {
  consoleReplace,
  withConsoleReplace,
  type WithConsoleReplaceHandler,
} from './consoleReplace'

describe('consoleReplace perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100
  let argsCount = 0

  function countArgs(_console: unknown, _level: string, args: unknown[]) {
    argsCount += args.length
  }

  // Keeps the replaced method `log` and ends both replacements before the measurement, so that the global console
  // prints again. The kept method still calls its handler
  function createRepeatedLog(handler: WithConsoleReplaceHandler) {
    const restoreBase = consoleReplace(countArgs)
    const restore = consoleReplace(handler)
    const { log } = console
    restore()
    restoreBase()
    return () => {
      for (let i = 0; i < CALLS_COUNT; i++) {
        log('message', i)
      }
      return argsCount
    }
  }

  function createRepeatedReplace() {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = consoleReplace
    return () => {
      for (let i = 0; i < CALLS_COUNT; i++) {
        const restore = target(countArgs)
        restore()
      }
    }
  }

  function createRepeatedRun() {
    const run = withConsoleReplace(countArgs)
    return () => {
      let sum = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        sum += run(() => i)
      }
      return sum
    }
  }

  it('calls of a replaced method, replacements, and runs', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        // The handler drops the call
        createRepeatedLog(countArgs),
        // The handler passes the call to the replacement before it
        createRepeatedLog((console, level, args: unknown[]) => {
          console[level](...args)
        }),
        createRepeatedReplace(),
        createRepeatedRun(),
      ],
    })
    console.log(
      '[test][consoleReplace] measured calls, replacements, and runs' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [2701 +/- 101, 9407 +/- 6, 496812 +/- 9485, 538202 +/- 4684]
    // gc.allocatedBytes.absoluteDiff: [6400 +/- 0, 12800 +/- 0, 422400 +/- 0, 471272 +/- 0]
  })
})
