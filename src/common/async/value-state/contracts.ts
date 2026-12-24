import type { PromiseLikeOrValue } from 'src/common/types/common'
import type { ValueState } from './ValueState'

/**
 * The fields of a ValueState. They are independent, so a state can hold a value beside a new load and beside an error
 */
export interface IValueState<TValue> {
  value?: TValue
  loading?: null | boolean
  /** Whether the state holds a value, because the value can be undefined too */
  hasValue?: null | boolean
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- An error can be any value, as the reason of PromiseRejectedResult, and code reads its message without a cast
  error?: any
  /** Whether the state holds an error, because the error can be undefined too */
  hasError?: null | boolean
}

/** The same as StateOrValue */
export type ValueStateOrValue<T> = ValueState<T> | T
/** A value, or a function that gives it */
export type FuncOrValue<TValue> = (() => TValue) | TValue
/** A state, or a value without a state */
export type StateOrValue<TValue> = ValueState<TValue> | TValue
/** A value or its state, a promise of either, or a function that gives any of them */
export type AsyncOrValue<TValue> = FuncOrValue<
  PromiseLikeOrValue<StateOrValue<TValue>>
>
/** The type of the value that a state T holds, or T itself when it is no state */
export type OfValueStateOrValue<T> =
  T extends ValueStateOrValue<infer U> ? U : never
/** OfValueStateOrValue of each item of a tuple, or of each property of an object */
export type OfValueStateOrValues<T> = {
  [K in keyof T]: OfValueStateOrValue<T[K]>
}
/**
 * Like update of a store: replaces a value of type Current by the result of updater, which it calls with that value
 * before it returns
 */
export type ValueStateUpdater<T, Current = T> = (
  updater: (value: Current) => T,
) => void
