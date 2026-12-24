import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance, calcPerformanceAsync } from 'rdtsc/node'
import type { ValueState } from './ValueState'
import {
  asyncToValueState,
  createValueState,
  resolveValueStatesFunc,
  toValueState,
} from './helpers'

describe('value-state perf', () => {
  // A call lasts a few steps of the counter, and calcPerformanceAsync awaits each measured function, so each measured
  // function makes many calls
  const CALLS_COUNT = 100
  const STATES_COUNT = 16

  function createStates() {
    return Array.from({ length: STATES_COUNT }, (_, i) => toValueState(i))
  }

  it('a new state, two states with values, and a state without a value', () => {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const create = toValueState
    const resolve = resolveValueStatesFunc
    const states = createStates()
    const loading = createValueState<number>({ loading: true })
    function add(a: number, b: number) {
      return a + b
    }
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += create(i).value!
          }
          return sum
        },
        () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            const state = states[i % STATES_COUNT]
            sum += resolve([state, states[0]], add).value!
          }
          return sum
        },
        () => {
          let count = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            if (resolve([states[i % STATES_COUNT], loading], add).loading) {
              count++
            }
          }
          return count
        },
      ],
    })
    console.log(
      '[test][value-state] measured a new state, two states with values, and a state without a value' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // Best cycles.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [3412 +/- 318, 15588 +/- 1074, 13095 +/- 1129]
    // Best gc.allocatedBytes.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [4000 +/- 0, 18400 +/- 0, 18400 +/- 0]
  })

  it('loads of a value, of a promise, of a rejected promise, and through an updater', async () => {
    const load = asyncToValueState
    const states = createStates()
    const resolved = Promise.resolve(1)
    const rejected = Promise.reject<number>(new Error('error'))
    // The first load of it comes too late for Node.js, which would report an unhandled rejection
    rejected.catch(() => {})
    let stored: ValueState<number> | null | undefined
    function updater(
      update: (
        state: ValueState<number> | null | undefined,
      ) => ValueState<number>,
    ) {
      stored = update(stored)
    }
    const result = await calcPerformanceAsync({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        async () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += (await load(i, states[i % STATES_COUNT])).value!
          }
          return sum
        },
        async () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += (await load(resolved, states[i % STATES_COUNT])).value!
          }
          return sum
        },
        async () => {
          let count = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            if ((await load(rejected, states[i % STATES_COUNT])).hasError) {
              count++
            }
          }
          return count
        },
        async () => {
          let sum = 0
          for (let i = 0; i < CALLS_COUNT; i++) {
            sum += (await load(resolved, updater)).value!
          }
          return sum
        },
      ],
    })
    console.log(
      '[test][value-state] measured loads of a value, of a promise, of a rejected promise, and through an updater' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // Best cycles.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [26085 +/- 2936, 38843 +/- 798, 92311 +/- 2598, 42343 +/- 1280]
    // Best gc.allocatedBytes.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [36168 +/- 0, 76968 +/- 0, 76960 +/- 0, 88168 +/- 0]
  })
})
