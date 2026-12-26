import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { StackPool } from './StackPool'

describe('StackPool perf', () => {
  // The time is measured in steps of a counter. Each measured function makes many calls, so that it lasts many steps
  const CALLS_COUNT = 100

  // Takes objects from the stack and gives them back, so that each call finds the same objects
  function createRepeatedCall(storedCount: number, count: number) {
    const stackPool = new StackPool<object>()
    for (let i = 0; i < storedCount; i++) {
      stackPool.release([{}])
    }
    return () => {
      for (let i = 0; i < CALLS_COUNT; i++) {
        stackPool.release(stackPool.get(count))
      }
      return stackPool.size
    }
  }

  it('get and release of 1 object, of 10 objects, and of 1 object of an empty stack', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedCall(10, 1),
        createRepeatedCall(10, 10),
        createRepeatedCall(0, 1),
      ],
    })
    console.log(
      '[test][StackPool] measured get with release of 1 object, of 10 objects, and of 1 object of an empty stack' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [14495 +/- 1585, 24694 +/- 1792, 10731 +/- 1239]
    // gc.allocatedBytes.absoluteDiff: [5600 +/- 0, 28000 +/- 0, 3200 +/- 0]
  })
})
