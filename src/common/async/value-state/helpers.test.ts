import { describe, it, expect, expectTypeOf } from 'vitest'
import type { AsyncOrValue, IValueState } from './contracts'
import { ValueState } from './ValueState'
import {
  asyncToValueState,
  createValueState,
  resolveValueStatesFunc,
  toValueState,
  toValueStateError,
} from './helpers'

describe('createValueState', () => {
  it('base', () => {
    function test(state: ValueState<unknown>, expected: IValueState<unknown>) {
      expect(state).toBeInstanceOf(ValueState)
      expect(state).toMatchObject(expected)
    }
    const empty = {
      value: undefined,
      loading: false,
      hasValue: false,
      error: undefined,
      hasError: false,
    }
    const error = new Error('error')
    test(createValueState(), empty)
    test(createValueState({}), empty)
    const props = {
      value: 1,
      loading: true,
      hasValue: true,
      error,
      hasError: true,
    }
    test(createValueState(props), props)
    test(toValueState(1), { ...empty, value: 1, hasValue: true })
    test(toValueState(undefined), { ...empty, hasValue: true })
    test(toValueStateError(error), { ...empty, error, hasError: true })
    test(toValueStateError(undefined), { ...empty, hasError: true })
    expect(toValueState(1)[Symbol.toStringTag]).toBe('ValueState')
  })
})

describe('resolveValueStatesFunc', () => {
  function sum(a: number, b: number) {
    return a + b
  }

  it('base', () => {
    expect(
      resolveValueStatesFunc([toValueState(1), toValueState(2)], sum),
    ).toMatchObject({
      value: 3,
      hasValue: true,
      loading: false,
      hasError: false,
    })
    expect(
      resolveValueStatesFunc(
        [toValueState(1), createValueState<number>({ loading: true })],
        sum,
      ),
    ).toMatchObject({
      value: undefined,
      hasValue: false,
      loading: true,
    })
    const funcError = new Error('func error')
    expect(
      resolveValueStatesFunc([toValueState(1)], () => {
        throw funcError
      }),
    ).toMatchObject({
      value: undefined,
      hasValue: false,
      error: funcError,
      hasError: true,
    })
    const stateError = new Error('state error')
    expect(
      resolveValueStatesFunc(
        [toValueStateError<number>(stateError), toValueState(2)],
        sum,
      ),
    ).toMatchObject({
      value: undefined,
      hasValue: false,
      error: stateError,
      hasError: true,
    })
  })

  it('calls func also for an empty list of states', () => {
    expect(resolveValueStatesFunc([], () => 1)).toEqual(toValueState(1))
  })

  it('is loading if one of the states is, and has the first error of the states', () => {
    const error1 = new Error('error 1')
    const error2 = new Error('error 2')
    // A state can keep its value while it loads again and after a load that failed
    const loading = createValueState({
      value: 1,
      hasValue: true,
      loading: true,
    })
    const failed = createValueState({
      value: 2,
      hasValue: true,
      error: error1,
      hasError: true,
    })
    const failed2 = toValueStateError<number>(error2)
    expect(resolveValueStatesFunc([loading, failed], sum)).toEqual(
      createValueState({
        value: 3,
        hasValue: true,
        loading: true,
        error: error1,
        hasError: true,
      }),
    )
    let countCalls = 0
    function count() {
      countCalls++
    }
    expect(resolveValueStatesFunc([failed, failed2], count)).toEqual(
      toValueStateError(error1),
    )
    expect(countCalls).toBe(0)
    // An error can be any value, also a falsy one
    expect(
      resolveValueStatesFunc([toValueStateError<number>(0), failed2], sum),
    ).toEqual(toValueStateError(0))
  })

  it('types', () => {
    const state = resolveValueStatesFunc(
      [toValueState(1), toValueState('a')],
      (a, b) => {
        expectTypeOf(a).toEqualTypeOf<number>()
        expectTypeOf(b).toEqualTypeOf<string>()
        return `${a}${b}`
      },
    )
    expectTypeOf(state).toEqualTypeOf<ValueState<string>>()
    expect(state.value).toBe('1a')
    // A state without a value fits a parameter of any type
    resolveValueStatesFunc(
      [createValueState({ loading: true })],
      (a: number) => a,
    )
    resolveValueStatesFunc([toValueStateError('error')], (a: number) => a)
  })

  it('errors', () => {
    expect(() =>
      resolveValueStatesFunc([toValueState(1), 2 as never], sum),
    ).toThrow(
      new Error('[resolveValueStatesFunc] values[1] should be a ValueState'),
    )
  })
})

describe('asyncToValueState', () => {
  const error = new Error('error')

  /** The state after the load of a value */
  function toLoaded(value: number) {
    return createValueState({ value, hasValue: true, error: null })
  }

  it('base', async () => {
    async function test(
      valueAsync: AsyncOrValue<number>,
      expected: ValueState<number>,
    ) {
      const state = await asyncToValueState(valueAsync)
      expect(state).toBeInstanceOf(ValueState)
      expect(state).toEqual(expected)
    }
    await test(1, toLoaded(1))
    await test(() => 1, toLoaded(1))
    await test(Promise.resolve(1), toLoaded(1))
    await test(() => Promise.resolve(1), toLoaded(1))
    await test(Promise.reject(error), toValueStateError(error))
    await test(() => Promise.reject(error), toValueStateError(error))
    await test(() => {
      throw error
    }, toValueStateError(error))
    // If valueAsync gives a state in place of a value, the result has all the fields of this state
    const loading = createValueState({
      value: 1,
      hasValue: true,
      loading: true,
    })
    await test(loading, loading)
    await test(() => Promise.resolve(loading), loading)
    await test(toValueStateError(error), toValueStateError(error))
  })

  it('writes into the given state', async () => {
    const state = toValueState(1)
    const result = asyncToValueState(Promise.resolve(2), state)
    // The state keeps its value while it loads and after an error
    expect(state).toEqual(
      createValueState({ value: 1, hasValue: true, loading: true }),
    )
    expect(await result).toBe(state)
    expect(state).toEqual(toLoaded(2))
    await asyncToValueState(Promise.reject(error), state)
    expect(state).toEqual(
      createValueState({ value: 2, hasValue: true, error, hasError: true }),
    )
    await asyncToValueState(Promise.resolve(3), state)
    expect(state).toEqual(toLoaded(3))
  })

  it('writes a value that is no promise before it returns', () => {
    const state = createValueState<number>()
    void asyncToValueState(() => 1, state)
    expect(state).toEqual(toLoaded(1))
  })

  it('with an updater, writes into the state that the updater has at each write', async () => {
    let state: ValueState<number> | null = null
    let countUpdates = 0
    function updater(
      update: (o: ValueState<number> | null) => ValueState<number>,
    ) {
      state = update(state)
      countUpdates++
    }
    const result = asyncToValueState(Promise.resolve(1), updater)
    expect(state!).toEqual(createValueState({ loading: true }))
    // Other code replaces the state while the value loads
    const stateNew = toValueState(10)
    state = stateNew
    expect(await result).toBe(stateNew)
    expect(stateNew).toEqual(toLoaded(1))
    expect(countUpdates).toBe(2)
  })

  it('rejects with an error of the updater', async () => {
    const state = createValueState<number>()
    const result = asyncToValueState(Promise.resolve(1), update => {
      update(state)
      // The method update of a store throws like this when a subscriber of the store throws at the new value
      if (state.hasValue && !state.hasError) {
        throw error
      }
    })
    await expect(result).rejects.toBe(error)
    expect(state).toEqual(toLoaded(1))
  })
})
