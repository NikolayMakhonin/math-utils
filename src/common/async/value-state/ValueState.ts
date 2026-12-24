import type { IValueState } from './contracts'

/**
 * A value together with the state of its load: whether it loads now, and the error of a load that failed.
 * It is a class, so that code can tell a state from a value that is a plain object
 */
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment -- IValueState declares
   the error as any */
export class ValueState<TValue> implements IValueState<TValue> {
  constructor(props?: null | IValueState<TValue>) {
    this.value = props?.value
    this.loading = props?.loading ?? false
    this.hasValue = props?.hasValue ?? false
    this.error = props?.error
    this.hasError = props?.hasError ?? false
  }

  value?: TValue
  loading?: null | boolean
  hasValue?: null | boolean
  error?: any
  hasError?: null | boolean

  get [Symbol.toStringTag]() {
    return 'ValueState' as const
  }
}
