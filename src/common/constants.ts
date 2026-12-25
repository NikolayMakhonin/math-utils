// eslint-disable-next-line func-style, @typescript-eslint/no-empty-function -- a constant, empty by its purpose
export const EMPTY_FUNC = () => {}
/* eslint-disable @typescript-eslint/no-explicit-any -- Hot code uses these constants, because [] creates a new array at
   every use. A constant has one type in all its uses, and only the type `any` lets correct code use it as a collection
   of any type without type errors. A generic function would give each use its own type, but it is slower in browsers */
export const EMPTY_ARRAY: readonly any[] = /* @__PURE__ */ Object.freeze([])
export const EMPTY_SET: ReadonlySet<any> = new Set()
export const EMPTY_MAP: ReadonlyMap<any, any> = new Map()
/* eslint-enable @typescript-eslint/no-explicit-any */
