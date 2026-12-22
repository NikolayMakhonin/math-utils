import { delay } from 'src/common/async/wait/delay'
import { waitClockTimeMock } from 'src/common/async/wait/waitClockTimeMock'
import { LogLevel } from 'src/common/debug'
import { ClockMock } from 'src/common/time/clock'
import {
  createTaskRepeated,
  type CreateTaskRepeatedResult,
  type TaskRunOptionsRepeated,
} from '../TaskRepeated'
import type { TaskRepeatStrategy } from '../types'

/** A call on the tasks of createTaskRepeated(), at its time in ms from the start of the run */
export type TaskCall = {
  time: number
  call: (tasks: CreateTaskRepeatedResult<null>) => void
}

export type GetExecutionTimesOptions = {
  /** Options of the call of run() that starts the run */
  runOptions?: null | TaskRunOptionsRepeated
  /** How long each execution takes, in ms; null - it ends at once */
  executionDuration?: null | number
  /** Calls that come during the run */
  calls?: null | TaskCall[]
}

/**
 * Returns the times of the executions of a repeated task by repeatStrategy, counted on a mock clock from the start of its run.
 * The executions succeed or fail in the order of isSuccessList.
 * The run ends after the last of them, or earlier when the strategy ends it
 */
export async function getExecutionTimes(
  isSuccessList: boolean[],
  repeatStrategy: TaskRepeatStrategy,
  options?: null | GetExecutionTimesOptions,
): Promise<number[]> {
  const clock = new ClockMock()
  const timeStart = clock.time.value()
  const executionTimes: number[] = []
  const executionError = new Error('[test] the execution fails as planned')
  const tasks = createTaskRepeated(
    async (args, { abortSignal }) => {
      executionTimes.push(clock.time.value() - timeStart)
      const isSuccess = isSuccessList[executionTimes.length - 1]
      if (executionTimes.length >= isSuccessList.length) {
        tasks.repeated.skipRepeat()
      }
      await delay(options?.executionDuration, abortSignal, clock)
      if (!isSuccess) {
        throw executionError
      }
    },
    null,
    { clock, repeatStrategy, logLevel: LogLevel.none },
  )
  options?.calls?.forEach(({ time, call }) => {
    clock.time.setTimeout(() => {
      call(tasks)
    }, time)
  })
  await waitClockTimeMock(
    clock.time,
    tasks.repeated.run(options?.runOptions).catch(error => {
      // The run ends with the error of its last execution when that execution fails
      if (error !== executionError) {
        throw error
      }
    }),
  )
  return executionTimes
}
