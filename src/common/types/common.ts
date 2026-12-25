/* eslint-disable @typescript-eslint/no-explicit-any -- Every object has to fit this type, also an instance of a class
   and an object typed by an interface. Record<string, unknown> refuses these two, because they have no index
   signature */
export type Obj = Record<string, any>
/* eslint-enable @typescript-eslint/no-explicit-any */

export type PartialWithNull<T, Keys extends keyof T = keyof T> = {
  [P in Keys]?: T[P] | null
} & Omit<T, Keys>

export type RequiredNonNullable<T, Keys extends keyof T = keyof T> = {
  [P in Keys]-?: NonNullable<T[P]>
} & Omit<T, Keys>

export type NumberRangeOptional = [
  from: number | undefined | null,
  to: number | undefined | null,
]

export type NumberRange = [from: number, to: number]

export type PromiseOrValue<T> = Promise<T> | T

export type PromiseLikeOrValue<T> = PromiseLike<T> | T

export type OfPromiseLike<T> = T extends PromiseLike<infer U> ? U : T

export type Unsubscribe = () => void

export type Func<This, Args extends unknown[], Result> = (
  this: This,
  ...args: Args
) => Result

/* eslint-disable @typescript-eslint/no-explicit-any -- Every function has to fit this type, and every call of a value
   of this type has to pass the type check. Only the type `any` for the parameters gives both. With `unknown`, a
   function with typed parameters does not fit, and with `never`, no call passes */
export type FuncAny = Func<any, any[], any>
/* eslint-enable @typescript-eslint/no-explicit-any */

export type Mutable<T> = {
  -readonly [P in keyof T]: T[P]
}

export type Ref<T> = { value: T }

/**
 * Union of the values of an `as const` object that replaces an enum:
 * for `const Status = { learn: 'l', known: 'k' } as const`,
 * `EnumOf<typeof Status>` is 'l' | 'k'
 */
export type EnumOf<T> = T[keyof T]
