import type { PromiseOrValue } from 'src/common/types/common'

/** Gives the value itself if it is right, or a corrected one */
export type Correct<T> = (value: T) => T
/** Like Correct, but it also gets the default correction, which it can call */
export type CorrectWithDefault<T> = (value: T, correctDefault: Correct<T>) => T

/** Converts a value of the type From into its form of the type To */
export type ConvertTo<From, To> = (from: From) => To
/** Converts the form of the type To back into a value of the type From */
export type ConvertFrom<From, To> = (to: To) => From

export type ConverterTo<From, To> = {
  to: ConvertTo<From, To>
}
export type ConverterFrom<From, To> = {
  from: ConvertFrom<From, To>
}

/**
 * Converts a value into another form by `to`, and this form back into the value by `from`.
 * The function `to` takes ToFrom and gives ToTo, and `from` takes FromTo and gives FromFrom. The last two are needed
 * only if `from` does not take exactly what `to` gives, or does not give exactly what `to` takes. For example, `from`
 * can also give null for a text that `to` never gives
 */
export type Converter<
  ToFrom,
  ToTo,
  FromTo = ToTo,
  FromFrom = ToFrom,
> = ConverterTo<ToFrom, ToTo> & ConverterFrom<FromFrom, FromTo>

/** Like ConvertTo, but it also gets the default conversion, which it can call */
export type ConvertWithDefaultTo<From, To> = (
  from: From,
  convertDefault: ConvertTo<From, To>,
) => To
/** Like ConvertFrom, but it also gets the default conversion, which it can call */
export type ConvertWithDefaultFrom<From, To> = (
  to: To,
  convertDefault: ConvertFrom<From, To>,
) => From
export type ConverterWithDefaultTo<From, To> = {
  to: ConvertWithDefaultTo<From, To>
}
export type ConverterWithDefaultFrom<From, To> = {
  from: ConvertWithDefaultFrom<From, To>
}
/** Like Converter, but both functions also get their default conversion, which they can call */
export type ConverterWithDefault<
  ToFrom,
  ToTo,
  FromTo = ToTo,
  FromFrom = ToFrom,
> = ConverterWithDefaultTo<ToFrom, ToTo> &
  ConverterWithDefaultFrom<FromFrom, FromTo>

/** Like ConvertTo, but it can give a promise of the result */
export type ConvertToAsync<From, To> = (from: From) => PromiseOrValue<To>
/** Like ConvertFrom, but it can give a promise of the result */
export type ConvertFromAsync<From, To> = (to: To) => PromiseOrValue<From>

export type ConverterToAsync<From, To> = {
  to: ConvertToAsync<From, To>
}
export type ConverterFromAsync<From, To> = {
  from: ConvertFromAsync<From, To>
}
/** Like Converter, but both functions can give a promise of their result */
export type ConverterAsync<
  ToFrom,
  ToTo,
  FromTo = ToTo,
  FromFrom = ToFrom,
> = ConverterToAsync<ToFrom, ToTo> & ConverterFromAsync<FromFrom, FromTo>

/** Like ConvertWithDefaultTo, but both conversions can give a promise of their result */
export type ConvertWithDefaultToAsync<From, To> = (
  from: From,
  convertDefault: ConvertToAsync<From, To>,
) => PromiseOrValue<To>
/** Like ConvertWithDefaultFrom, but both conversions can give a promise of their result */
export type ConvertWithDefaultFromAsync<From, To> = (
  to: To,
  convertDefault: ConvertFromAsync<From, To>,
) => PromiseOrValue<From>
export type ConverterWithDefaultToAsync<From, To> = {
  to: ConvertWithDefaultToAsync<From, To>
}
export type ConverterWithDefaultFromAsync<From, To> = {
  from: ConvertWithDefaultFromAsync<From, To>
}
/** Like ConverterWithDefault, but all conversions can give a promise of their result */
export type ConverterWithDefaultAsync<
  ToFrom,
  ToTo,
  FromTo = ToTo,
  FromFrom = ToFrom,
> = ConverterWithDefaultToAsync<ToFrom, ToTo> &
  ConverterWithDefaultFromAsync<FromFrom, FromTo>
