import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { globToRelative } from './globToRelative'

describe('globToRelative perf', () => {
  // A line of a pattern file and the path of the folder of that file
  type Line = [glob: string, relativePath: string]

  // Each call gets another line, as the lines of a pattern file differ
  const LINES_COUNT = 16

  function createLines(getLine: (index: number) => Line): Line[] {
    return Array.from({ length: LINES_COUNT }, (_, index) => getLine(index))
  }

  const LINES_ROOT = createLines(index => [`*.log${index}`, ''])
  const LINES_FOLDER = createLines(index => [
    `*.log${index}`,
    `src/sub${index}`,
  ])
  const LINES_LEADING_SLASH = createLines(index => [`/build${index}`, 'src'])
  const LINES_NEGATED = createLines(index => [`!keep${index}.log`, 'src'])
  const LINES_EXCLUDED = createLines(index => [`^*.log${index}`, 'src'])
  const LINES_ESCAPED = createLines(index => [`\\#*${index}\\#`, 'src'])
  const LINES_FOLDER_GLOB_SYNTAX = createLines(index => [
    '*.log',
    `app/(group${index})`,
  ])
  // The test looks up every result in this set, so that the engine cannot skip the work of making the result
  const RESULTS = new Set(
    [
      ...LINES_ROOT,
      ...LINES_FOLDER,
      ...LINES_LEADING_SLASH,
      ...LINES_NEGATED,
      ...LINES_EXCLUDED,
      ...LINES_ESCAPED,
      ...LINES_FOLDER_GLOB_SYNTAX,
    ].map(o => globToRelative(o[0], o[1])),
  )
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  function createRepeatedCall(lines: Line[]) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = globToRelative
    return () => {
      let count = 0
      for (let i = 0; i < CALLS_COUNT; i++) {
        const line = lines[i % LINES_COUNT]
        if (RESULTS.has(target(line[0], line[1]))) {
          count++
        }
      }
      return count
    }
  }

  it('lines of the root file, of a file in a folder, with a leading slash, negated, excluded, escaped, and in a folder with glob syntax', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(LINES_ROOT),
        createRepeatedCall(LINES_FOLDER),
        createRepeatedCall(LINES_LEADING_SLASH),
        createRepeatedCall(LINES_NEGATED),
        createRepeatedCall(LINES_EXCLUDED),
        createRepeatedCall(LINES_ESCAPED),
        createRepeatedCall(LINES_FOLDER_GLOB_SYNTAX),
      ],
    })
    console.log(
      '[test][globToRelative] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [339719 +/- 50996, 658363 +/- 108444, 474820 +/- 72956, 756678 +/- 111907,
    // 693490 +/- 101008, 1236301 +/- 167950, 790669 +/- 110397]
    // gc.allocatedBytes.absoluteDiff: [40576 +/- 0, 93376 +/- 0, 46400 +/- 0, 95616 +/- 0, 80000 +/- 0, 124800 +/- 0,
    // 117376 +/- 0]
  })
})
