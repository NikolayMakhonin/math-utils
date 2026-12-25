import { inspect } from 'util'
import * as path from 'path'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { pathNormalize } from './pathNormalize'

describe('pathNormalize perf', () => {
  // Each call gets another path, as in a walk of a folder, because a repeated path can give a wrong result. On one
  // path, one form of this function was five times faster than another form, while on 16 different paths both took the
  // same time
  const PATHS_COUNT = 16
  const SUBPATHS_POSIX: string[] = []
  const SUBPATHS_WINDOWS: string[] = []
  const ABSOLUTE_PATHS_POSIX: string[] = []
  const ABSOLUTE_PATHS_WINDOWS: string[] = []
  for (let i = 0; i < PATHS_COUNT; i++) {
    // The paths of a file as the callers get them from path.join and path.resolve on POSIX and on Windows
    const segments = ['src', `folder${i}`, 'object', `file${i}.ts`]
    SUBPATHS_POSIX.push(path.posix.join(...segments))
    SUBPATHS_WINDOWS.push(path.win32.join(...segments))
    ABSOLUTE_PATHS_POSIX.push(
      path.posix.resolve('/home/user/projects/app', ...segments),
    )
    ABSOLUTE_PATHS_WINDOWS.push(
      path.win32.resolve('D:\\projects\\app', ...segments),
    )
  }
  // The test looks up every result in this set, because callers use a result as a key too
  const RESULTS = new Set(
    [
      ...SUBPATHS_POSIX,
      ...SUBPATHS_WINDOWS,
      ...ABSOLUTE_PATHS_POSIX,
      ...ABSOLUTE_PATHS_WINDOWS,
    ].map(o => pathNormalize(o)),
  )
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  function createRepeatedCall(filePaths: string[]) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = pathNormalize
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        if (RESULTS.has(target(filePaths[i % PATHS_COUNT]))) {
          count++
        }
      }
      return count
    }
  }

  it('pathNormalize on relative and absolute paths of POSIX and of Windows', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(SUBPATHS_POSIX),
        createRepeatedCall(SUBPATHS_WINDOWS),
        createRepeatedCall(ABSOLUTE_PATHS_POSIX),
        createRepeatedCall(ABSOLUTE_PATHS_WINDOWS),
      ],
    })
    console.log(
      '[test][pathNormalize] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [24615 +/- 6783, 128221 +/- 24809, 31869 +/- 7493, 183231 +/- 31607]
    // gc.allocatedBytes.absoluteDiff: [0 +/- 0, 33088 +/- 0, 0 +/- 0, 61088 +/- 0]
  })
})
