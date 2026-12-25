import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { describe, it, expect } from 'vitest'
import { PriorityQueue } from './PriorityQueue'
import { AbortSignalMock } from 'src/common/test/AbortSignalMock'
import {
  type Priority,
  priorityCreate,
} from 'src/common/async/priority/Priority'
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

  it('gives the error of func, and then starts the next functions', async () => {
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

  it('starts the function with the smallest priority first, and equal ones in the order of the calls', async () => {
    /**
     * Adds one function for each number, with this number as its priority, or without a priority for null. Expected
     * holds the indexes of these numbers in the order in which the functions should start
     */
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
    // No priority is the same as the priority 0
    await test([2, null, 1, 0, -1], [4, 1, 3, 2, 0])
    await test([0, null, 0, null], [0, 1, 2, 3])
  })

  it('the order does not depend on how many functions the queue has run before', async () => {
    /** Adds two functions ten times. The second one has the smaller priority, so it should start first every time */
    async function test(priority: Priority, prioritySmaller: Priority | null) {
      const queue = new PriorityQueue()
      for (let i = 0; i < 10; i++) {
        const log: string[] = []
        await Promise.all([
          queue.run(() => {
            log.push('larger priority')
          }, priority),
          queue.run(() => {
            log.push('smaller priority')
          }, prioritySmaller),
        ])
        expect(log).toEqual(['smaller priority', 'larger priority'])
      }
    }

    await test(priorityCreate(10), null)
    // The first priority has the parts 0 and 5, the second one only the part 0
    await test(priorityCreate(5, priorityCreate(0)), priorityCreate(0))
  })

  it('a smaller priority starts first also when it is added two microtasks after the other one', async () => {
    for (let microtasksCount = 0; microtasksCount <= 2; microtasksCount++) {
      const queue = new PriorityQueue()
      const log: string[] = []
      const first = queue.run(() => {
        log.push('priority 1')
      }, priorityCreate(1))
      for (let i = 0; i < microtasksCount; i++) {
        await Promise.resolve()
      }
      const second = queue.run(() => {
        log.push('priority 0')
      }, priorityCreate(0))
      await Promise.all([first, second])
      expect(log).toEqual(['priority 0', 'priority 1'])
    }
  })

  it('code that awaits a function can add the next one before a larger priority starts', async () => {
    const queue = new PriorityQueue()
    const log: string[] = []
    async function runTwice(order: number) {
      for (let i = 0; i < 2; i++) {
        await queue.run(() => {
          log.push(`priority ${order}`)
        }, priorityCreate(order))
      }
    }
    await Promise.all([runTwice(1), runTwice(0)])
    expect(log).toEqual([
      'priority 0',
      'priority 0',
      'priority 1',
      'priority 1',
    ])
  })

  it('a task waits for setReadyToRun(true), and meanwhile the queue starts other functions', async () => {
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

  it('among equal priorities, the order of runTask decides, not that of setReadyToRun', async () => {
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

  it('a task has to wait again after setReadyToRun(false)', async () => {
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

  // A queue that searches all its functions for the next ready one at each start exceeds the time limit of this test:
  // an earlier version did so and needed 3.7 s here
  it(
    'a waiting task does not slow down the other functions',
    { timeout: 1000 },
    async () => {
      const queue = new PriorityQueue()
      const task = queue.runTask(() => 'task')
      const runs = Array.from({ length: 1000 }, (_, i) => queue.run(() => i))
      expect(await runs[runs.length - 1]).toBe(runs.length - 1)
      task.setReadyToRun(true)
      expect(await task.result).toBe('task')
    },
  )

  it('an abort rejects at once what waits, and func never starts', async () => {
    /**
     * Adds a function by the method run, a ready task, and a task that is not ready, all with one signal. The signal
     * aborts before they are added if isAbortedBefore is true, and while they wait otherwise
     */
    async function test(isAbortedBefore: boolean) {
      const queue = new PriorityQueue()
      const abortController = new AbortControllerFast()
      const { signal } = abortController
      const reason = new Error('reason')
      const log: string[] = []
      function func() {
        log.push('aborted')
      }
      // This function runs until the test has received all rejections. If a rejection waited for the turn of its
      // function, it would never come, and the test would fail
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

  it('func gets the abort signal, and an abort while func runs does not change its result', async () => {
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

  it('a function does not start after an abort, also when another callback of the signal throws', async () => {
    const queue = new PriorityQueue()
    const abortController = new AbortControllerFast()
    const { signal } = abortController
    const reason = new Error('reason')
    const error = new Error('subscriber')
    // The signal calls its callbacks one after another and stops at one that throws, so it does not call the callback
    // of the queue, which was subscribed later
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

  it('the queue keeps no subscription to the abort signal of a function that has started', async () => {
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
