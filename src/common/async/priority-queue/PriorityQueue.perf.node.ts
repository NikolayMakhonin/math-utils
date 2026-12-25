import { inspect } from 'util'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { describe, it } from 'vitest'
import { calcPerformanceAsync } from 'rdtsc/node'
import { priorityCreate } from 'src/common/async/priority/Priority'
import { PriorityQueue } from './PriorityQueue'
import type { PriorityQueueRunFunc } from './contracts'

describe('PriorityQueue perf', () => {
  // A run lasts a few steps of the counter, and calcPerformanceAsync awaits each measured function, so each measured
  // function makes many runs
  const RUNS_COUNT = 100
  const PRIORITIES = [0, 1, 2, 3].map(order => priorityCreate(order))

  it('runs together, one after another, with a signal, of promises, and behind a waiting task', async () => {
    const queue = new PriorityQueue()
    const queueWithTask = new PriorityQueue()
    // It never gets ready
    queueWithTask.runTask(() => null, priorityCreate(-1))
    const { signal } = new AbortControllerFast()
    let runCount = 0

    function func(): number {
      runCount++
      return runCount
    }

    function funcAsync(): Promise<number> {
      runCount++
      return Promise.resolve(runCount)
    }

    /** The last run has the last priority, so it ends after all others */
    function createRunsTogether(
      target: PriorityQueue,
      runFunc: PriorityQueueRunFunc<number>,
      abortSignal: typeof signal | null,
    ) {
      return async () => {
        let last: Promise<number> | null = null
        for (let i = 0; i < RUNS_COUNT; i++) {
          last = target.run(runFunc, PRIORITIES[i % 4], abortSignal)
        }
        return await last
      }
    }

    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRunsTogether(queue, func, null),
        async () => {
          let sum = 0
          for (let i = 0; i < RUNS_COUNT; i++) {
            sum += await queue.run(func)
          }
          return sum
        },
        createRunsTogether(queue, func, signal),
        createRunsTogether(queue, funcAsync, null),
        createRunsTogether(queueWithTask, func, null),
      ],
    })
    console.log(
      '[test][PriorityQueue] measured the runs' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // Best cycles.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [88956 +/- 1821, 47320 +/- 2108, 120741 +/- 3196, 105674 +/- 1222, 89217 +/- 2397]
    // Best gc.allocatedBytes.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [72408 +/- 0, 92200 +/- 0, 88408 +/- 0, 97208 +/- 0, 72408 +/- 0]
  })
})
