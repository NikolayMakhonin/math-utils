import { ValueState } from './ValueState'
import type {
  AsyncOrValue,
  IValueState,
  OfValueStateOrValues,
  StateOrValue,
  ValueStateUpdater,
} from './contracts'
import type { PromiseLikeOrValue } from 'src/common/types/common'
import { isPromiseLike } from 'src/common/async/promise/isPromiseLike'

/** Creates a state with the fields of props, where a flag that they leave out is false */
export function createValueState<TValue>(
  props?: null | IValueState<TValue>,
): ValueState<TValue> {
  return new ValueState(props)
}

/** Creates the state of a loaded value */
export function toValueState<TValue>(value: TValue): ValueState<TValue> {
  return createValueState({
    value,
    hasValue: true,
  })
}

/** Creates the state of a failed load */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- The state has no value, so it should fit a variable for every kind of state, such as ValueState<number>. With the default type `unknown`, it would not
export function toValueStateError<TValue = any>(
  error: unknown,
): ValueState<TValue> {
  return createValueState({
    error,
    hasError: true,
  })
}

/**
 * Like Promise.all(values).then(values => func(...values)), but for states.
 * When every state has a value, the result has the value that func returns for them,
 * or the error that func throws and no value.
 * Otherwise the result has no value, and func is not called.
 * The result is loading when any state is loading,
 * and has the first error of the states when func throws none.
 * Throws for an item of `values` that is not a ValueState
 */
export function resolveValueStatesFunc<
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- With ValueState<unknown>, the call resolveValueStatesFunc([toValueStateError(error)], (value: number) => value) would not pass the type check
  TValues extends ValueState<any>[] | [],
  TResult,
>(
  values: TValues,
  func: (...values: OfValueStateOrValues<TValues>) => TResult,
): ValueState<TResult> {
  const result = createValueState<TResult>()
  result.hasValue = true
  const funcArgs: unknown[] = []
  for (let i = 0, len = values.length; i < len; i++) {
    const state: unknown = values[i]
    if (!(state instanceof ValueState)) {
      throw new Error(
        `[resolveValueStatesFunc] values[${i}] should be a ValueState`,
      )
    }
    if (state.loading) {
      result.loading = true
    }
    if (!state.hasValue) {
      result.hasValue = false
    }
    if (state.hasError && !result.hasError) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- IValueState declares the error as any
      result.error = state.error
      result.hasError = true
    }
    funcArgs[i] = state.value
  }

  if (result.hasValue) {
    try {
      // A loop cannot build the type of the tuple
      result.value = func(...(funcArgs as OfValueStateOrValues<TValues>))
    } catch (error) {
      result.hasValue = false
      result.error = error
      result.hasError = true
    }
  }
  return result
}

/**
 * Loads a value into a state, and resolves with this state, also if the load fails. The argument valueAsync is the
 * value, a promise of it, or a function that gives either of them. Without stateOrUpdater, it creates a new state.
 * It sets loading of the state at once, and at the end of the load it writes the value or the error. After an error,
 * the value from before stays in the state. If the load needs no promise, the value is in the state before the call
 * returns. If the loaded value is a ValueState, the state gets all its fields.
 * In place of a state, stateOrUpdater can be a function like the method update of a Svelte store. If the store is
 * empty, it gets a new state. If this function throws, the promise rejects.
 * If several calls load into one state, the call that ends last decides what it holds
 */
export async function asyncToValueState<TValue>(
  valueAsync: AsyncOrValue<TValue>,
  stateOrUpdater?: null | StateOrUpdater<TValue>,
): Promise<ValueState<TValue>> {
  const target = stateOrUpdater ?? createValueState<TValue>()
  changeState(target, writeLoadStart, undefined)

  let value: StateOrValue<TValue>
  try {
    const promiseOrValue =
      typeof valueAsync === 'function'
        ? (valueAsync as () => PromiseLikeOrValue<StateOrValue<TValue>>)()
        : valueAsync
    // Without a promise, the value is in the state before the call returns
    value = isPromiseLike(promiseOrValue)
      ? await promiseOrValue
      : promiseOrValue
  } catch (error) {
    return changeState(target, writeLoadError, error)
  }
  return changeState(target, writeLoadResult, value)
}

function writeLoadStart(state: ValueState<unknown>): void {
  state.loading = true
}

function writeLoadError(state: ValueState<unknown>, error: unknown): void {
  state.loading = false
  state.error = error
  state.hasError = true
}

function writeLoadResult<TValue>(
  state: ValueState<TValue>,
  value: StateOrValue<TValue>,
): void {
  if (value instanceof ValueState) {
    state.loading = value.loading
    state.value = value.value
    state.hasValue = value.hasValue
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- IValueState declares the error as any
    state.error = value.error
    state.hasError = value.hasError
  } else {
    state.loading = false
    state.value = value
    state.hasValue = true
    state.error = null
    state.hasError = false
  }
}

type StateOrUpdater<TValue> =
  | ValueState<TValue>
  | ValueStateUpdater<ValueState<TValue>, ValueState<TValue> | null | undefined>

/** Changes the state, or the one that the updater holds, or a new one when it holds none, and returns it */
function changeState<TValue, Arg>(
  stateOrUpdater: StateOrUpdater<TValue>,
  change: (state: ValueState<TValue>, arg: Arg) => void,
  arg: Arg,
): ValueState<TValue> {
  if (typeof stateOrUpdater !== 'function') {
    change(stateOrUpdater, arg)
    return stateOrUpdater
  }
  let result!: ValueState<TValue>
  stateOrUpdater(state => {
    result = state ?? createValueState<TValue>()
    change(result, arg)
    return result
  })
  return result
}
