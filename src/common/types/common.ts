/* eslint-disable @typescript-eslint/no-explicit-any -- An object type of any shape must fit this type, interfaces and
   class instances included, which a record of any accepts, while Record<string, unknown> rejects them, since they have
   no index signature */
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

/* eslint-disable @typescript-eslint/no-explicit-any -- Every function must fit this type, and every call of such a
   value must type-check, which any alone gives: parameters of unknown reject a function with typed parameters, and
   parameters of never allow no call */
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
