import type { Converter } from './types'

/* eslint-disable @typescript-eslint/no-explicit-any -- With the type `unknown`, the converter would not fit an option
   of the type Converter<Set<string>, string[]> */

/** Converts a Set into an array of its values, and an array back into a Set */
export const setArrayConverter: Converter<
  ReadonlySet<unknown>,
  any[],
  readonly unknown[],
  Set<any>
> = {
  to: set => Array.from(set),
  from: array => new Set(array),
}
