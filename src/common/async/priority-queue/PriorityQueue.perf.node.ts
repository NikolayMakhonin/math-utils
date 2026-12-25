import { inspect } from 'util'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { describe, it } from 'vitest'
import { calcPerformanceAsync } from 'rdtsc/node'
import { priorityCreate } from 'src/common/async/priority/Priority'
import { PriorityQueue } from './PriorityQueue'
import type { PriorityQueueRunFunc } from './contracts'

describe('PriorityQueue perf', () => {
  // The counter that measures the time has coarse steps, and calcPerformanceAsync awaits each measured function, which
  // takes time too. So each measured function makes many calls of run
  const RUNS_COUNT = 100
  const PRIORITIES = [0, 1, 2, 3].map(order => priorityCreate(order))

  it('calls of run together, one after another, with a signal, with promises, and beside a waiting task', async () => {
    const queue = new PriorityQueue()
    const queueWithTask = new PriorityQueue()
    // This task never gets ready, so it waits during the whole measurement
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

    /**
     * Gives a measured function that adds RUNS_COUNT functions at once and awaits only the one that it adds last. This
     * one has the largest of the four priorities, so it runs after all the others
     */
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
    // The results on one computer for each function after the empty one, the mean of 3 processes +/- its 95% interval:
    // cycles.absoluteDiff: [77794 +/- 1217, 42675 +/- 1854, 109151 +/- 1621, 95331 +/- 2771, 78802 +/- 1549]
    // gc.allocatedBytes.absoluteDiff: [69208 +/- 0, 89000 +/- 0, 85208 +/- 0, 94008 +/- 0, 69208 +/- 0]
  })
})
