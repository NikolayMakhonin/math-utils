import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { describe, it, expect } from 'vitest'
import { PriorityQueue } from './PriorityQueue'
import { AbortSignalMock } from 'src/common/test/AbortSignalMock'
import { priorityCreate } from 'src/common/async/priority/Priority'
import { ManualPromise } from 'src/common/async/promise/ManualPromise'
import { waitMicrotasks } from 'src/common/async/wait/waitMicrotasks'

describe('PriorityQueue', () => {
  it('gives the result of func, and null without func', async () => {
    const queue = new PriorityQueue()
    expect(await queue.run(() => 1)).toBe(1)
    expect(await queue.run<unknown>(() => undefined)).toBeUndefined()
    expect(await queue.run(() => Promise.resolve(2))).toBe(2)
    const thenable: PromiseLike<number> = {
      then: (...args) => Promise.resolve(3).then(...args),
    }
    expect(await queue.run(() => thenable)).toBe(3)
    expect(await queue.run(null)).toBeNull()
    expect(await queue.run(undefined)).toBeNull()
  })

  it('gives the error of func, and the next runs go on', async () => {
    const queue = new PriorityQueue()
    const error = new Error('test')
    const thrown = queue.run(() => {
      throw error
    })
    const rejected = queue.run(() => Promise.reject(error))
    const next = queue.run(() => 1)
    await expect(thrown).rejects.toBe(error)
    await expect(rejected).rejects.toBe(error)
    expect(await next).toBe(1)
  })

  it('runs one function at a time, after the synchronous code', async () => {
    const queue = new PriorityQueue()
    const log: string[] = []
    const wait = new ManualPromise()
    const first = queue.run(async () => {
      log.push('first starts')
      await wait.promise
      log.push('first ends')
    })
    const second = queue.run(() => {
      log.push('second')
    })
    expect(log).toEqual([])
    await waitMicrotasks()
    expect(log).toEqual(['first starts'])
    wait.resolve()
    await Promise.all([first, second])
    expect(log).toEqual(['first starts', 'first ends', 'second'])
  })

  it('runs the lowest priority first, and equal ones in the order of the calls', async () => {
    /** Adds a run for each order and gives their indexes in the order of the runs */
    async function test(orders: (number | null)[], expected: number[]) {
      const queue = new PriorityQueue()
      const result: number[] = []
      await Promise.all(
        orders.map((order, i) =>
          queue.run(() => {
            result.push(i)
          }, priorityCreate(order)),
        ),
      )
      expect(result).toEqual(expected)
    }

    await test([3, 1, 2], [1, 2, 0])
    await test([1, 0, 1, 0], [1, 3, 0, 2])
    await test([null, null, null], [0, 1, 2])
    // A run without a priority takes its call number, 1 for the first call, as the first part of its priority
    await test([null, 2, 1, 0], [3, 0, 2, 1])
  })

  it('a run that comes a microtask later still gets its place', async () => {
    const queue = new PriorityQueue()
    const log: string[] = []
    const low = queue.run(() => {
      log.push('low')
    }, priorityCreate(1))
    await Promise.resolve()
    const high = queue.run(() => {
      log.push('high')
    }, priorityCreate(0))
    await Promise.all([low, high])
    expect(log).toEqual(['high', 'low'])
  })

  it('a run that follows the end of another one goes before lower priorities', async () => {
    const queue = new PriorityQueue()
    const log: string[] = []
    async function runTwice(name: string, order: number) {
      for (let i = 0; i < 2; i++) {
        await queue.run(() => {
          log.push(name)
        }, priorityCreate(order))
      }
    }
    await Promise.all([runTwice('low', 1), runTwice('high', 0)])
    expect(log).toEqual(['high', 'high', 'low', 'low'])
  })

  it('a task waits for setReadyToRun(true), and other runs go on', async () => {
    const queue = new PriorityQueue()
    const log: string[] = []
    const task = queue.runTask(() => {
      log.push('task')
      return 1
    })
    await queue.run(() => {
      log.push('run')
    })
    await waitMicrotasks()
    expect(log).toEqual(['run'])
    task.setReadyToRun(true)
    expect(await task.result).toBe(1)
    expect(log).toEqual(['run', 'task'])
  })

  it('a ready task has the place of its call', async () => {
    const queue = new PriorityQueue()
    const log: string[] = []
    const tasks = ['0', '1', '2'].map(name =>
      queue.runTask(() => {
        log.push(name)
      }, priorityCreate(0)),
    )
    const run = queue.run(() => {
      log.push('run')
    }, priorityCreate(0))
    tasks[2].setReadyToRun(true)
    tasks[0].setReadyToRun(true)
    await Promise.all([tasks[0].result, tasks[2].result, run])
    expect(log).toEqual(['0', '2', 'run'])
  })

  it('setReadyToRun(false) takes the readiness back', async () => {
    const queue = new PriorityQueue()
    let runCount = 0
    const task = queue.runTask(() => {
      runCount++
    })
    task.setReadyToRun(false)
    task.setReadyToRun(true)
    task.setReadyToRun(true)
    task.setReadyToRun(false)
    await waitMicrotasks()
    expect(runCount).toBe(0)
    task.setReadyToRun(true)
    await task.result
    // A task runs once, whatever comes after its start
    task.setReadyToRun(false)
    task.setReadyToRun(true)
    await waitMicrotasks()
    expect(runCount).toBe(1)
  })

  it('many runs behind a task that is not ready', async () => {
    const queue = new PriorityQueue()
    const task = queue.runTask(() => 'task')
    // An earlier version searched the heap for a ready item before each run, which took 3.7 s for 1000 runs
    const runs = Array.from({ length: 3000 }, (_, i) => queue.run(() => i))
    expect(await runs[runs.length - 1]).toBe(runs.length - 1)
    task.setReadyToRun(true)
    expect(await task.result).toBe('task')
  })

  it('an abort rejects at once what waits, and func never starts', async () => {
    /** Aborts before the calls, or while a run, a ready task, and a task that is not ready wait */
    async function test(isAbortedBefore: boolean) {
      const queue = new PriorityQueue()
      const abortController = new AbortControllerFast()
      const { signal } = abortController
      const reason = new Error('reason')
      const log: string[] = []
      function func() {
        log.push('aborted')
      }
      // It runs until the rejections have come, so they do not wait for a turn
      const wait = new ManualPromise()
      const first = queue.run(() => wait.promise)

      if (isAbortedBefore) {
        abortController.abort(reason)
      }
      const run = queue.run(func, null, signal)
      const taskReady = queue.runTask(func, null, signal)
      taskReady.setReadyToRun(true)
      const task = queue.runTask(func, null, signal)
      const next = queue.run(() => {
        log.push('next')
      })
      abortController.abort(reason)

      await expect(run).rejects.toBe(reason)
      await expect(taskReady.result).rejects.toBe(reason)
      await expect(task.result).rejects.toBe(reason)
      expect(log).toEqual([])
      task.setReadyToRun(true)
      wait.resolve()
      await Promise.all([first, next])
      await waitMicrotasks()
      expect(log).toEqual(['next'])
    }

    await test(true)
    await test(false)
  })

  it('func gets the abort signal, and an abort during its run leaves the result to it', async () => {
    const queue = new PriorityQueue()
    const abortController = new AbortControllerFast()
    const { signal } = abortController
    const result = await queue.run(
      abortSignal => {
        expect(abortSignal).toBe(signal)
        abortController.abort()
        return 1
      },
      null,
      signal,
    )
    expect(result).toBe(1)
    expect(await queue.run(abortSignal => abortSignal)).toBeNull()
  })

  it('an abort stops a run also when an earlier subscriber of the signal throws', async () => {
    const queue = new PriorityQueue()
    const abortController = new AbortControllerFast()
    const { signal } = abortController
    const reason = new Error('reason')
    const error = new Error('subscriber')
    // The signal calls its subscribers one after another, so the queue does not hear of the abort
    signal.subscribe(() => {
      throw error
    })
    let isStarted = false
    const run = queue.run(
      () => {
        isStarted = true
      },
      null,
      signal,
    )
    expect(() => abortController.abort(reason)).toThrow(error)
    await expect(run).rejects.toBe(reason)
    expect(isStarted).toBe(false)
  })

  it('a run unsubscribes from the abort signal when it leaves the queue', async () => {
    const abortSignal = new AbortSignalMock()
    const queue = new PriorityQueue()
    expect(await queue.run(() => 1, null, abortSignal)).toBe(1)
    expect(await queue.run(() => Promise.resolve(2), null, abortSignal)).toBe(2)
    const task = queue.runTask(() => 3, null, abortSignal)
    task.setReadyToRun(true)
    expect(await task.result).toBe(3)
    expect(abortSignal.subscriptionCount).toBe(0)
  })
})
