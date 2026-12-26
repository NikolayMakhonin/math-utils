import type {
  Correct,
  CorrectWithDefault,
  ConvertWithDefaultTo,
  ConvertWithDefaultFrom,
  ConverterWithDefaultTo,
  ConverterWithDefaultFrom,
  ConverterWithDefault,
  ConvertTo,
  ConvertFrom,
  ConverterTo,
  ConverterFrom,
  Converter,
} from './types'

/**
 * Like `convert ?? convertDefault`, but the conversion `convert` gets `convertDefault` as its second argument and can
 * call it
 */
export function toConvertTo<From, To>(
  convert: ConvertWithDefaultTo<From, To> | undefined | null,
  convertDefault: ConvertTo<From, To>,
): ConvertTo<From, To> {
  if (convert == null) {
    return convertDefault
  }
  // One function for all conversions, because creating a new one for each of them takes time.
  // It ignores further arguments. `convert` can give it to a method such as `map`, which adds an index, and a default
  // conversion such as parseInt would take this index for its radix
  function convertDefaultUnary(from: From): To {
    return convertDefault(from)
  }
  return from => convert(from, convertDefaultUnary)
}

/** Like toConvertTo, but for the conversion back */
export function toConvertFrom<From, To>(
  convert: ConvertWithDefaultFrom<From, To> | undefined | null,
  convertDefault: ConvertFrom<From, To>,
): ConvertFrom<From, To> {
  return toConvertTo(convert, convertDefault)
}

/** Like toConvertTo, but for corrections */
export function toCorrect<T>(
  correct: CorrectWithDefault<T> | undefined | null,
  correctDefault: Correct<T>,
): Correct<T> {
  return toConvertTo(correct, correctDefault)
}

/**
 * Like toConvertTo, but `convertDefault` gets a default conversion too, which the result takes as its second argument
 */
export function toConvertWithDefaultTo<From, To>(
  convert: ConvertWithDefaultTo<From, To> | undefined | null,
  convertDefault: ConvertWithDefaultTo<From, To>,
): ConvertWithDefaultTo<From, To> {
  return convert == null
    ? convertDefault
    : (from, convertLast) => convert(from, o => convertDefault(o, convertLast))
}

/** Like toConvertWithDefaultTo, but for the conversion back */
export function toConvertWithDefaultFrom<From, To>(
  convert: ConvertWithDefaultFrom<From, To> | undefined | null,
  convertDefault: ConvertWithDefaultFrom<From, To>,
): ConvertWithDefaultFrom<From, To> {
  return toConvertWithDefaultTo(convert, convertDefault)
}

/** Like toConvertWithDefaultTo, but for corrections */
export function toCorrectWithDefault<T>(
  correct: CorrectWithDefault<T> | undefined | null,
  correctDefault: CorrectWithDefault<T>,
): CorrectWithDefault<T> {
  return toConvertWithDefaultTo(correct, correctDefault)
}

/** Like toConvertTo, but takes and gives objects with the function `to` */
export function toConverterTo<From, To>(
  converter: ConverterWithDefaultTo<From, To> | undefined | null,
  converterDefault: ConverterTo<From, To>,
): ConverterTo<From, To> {
  if (converter == null) {
    return converterDefault
  }
  // One function for all conversions, because creating a new one for each of them takes time
  function convertDefault(from: From): To {
    return converterDefault.to(from)
  }
  return {
    to: from => converter.to(from, convertDefault),
  }
}

/** Like toConvertFrom, but takes and gives objects with the function `from` */
export function toConverterFrom<From, To>(
  converter: ConverterWithDefaultFrom<From, To> | undefined | null,
  converterDefault: ConverterFrom<From, To>,
): ConverterFrom<From, To> {
  if (converter == null) {
    return converterDefault
  }
  // One function for all conversions, because creating a new one for each of them takes time
  function convertDefault(to: To): From {
    return converterDefault.from(to)
  }
  return {
    from: to => converter.from(to, convertDefault),
  }
}

/** Like toConvertTo, but takes and gives converters with both functions */
export function toConverter<From, To>(
  converter: ConverterWithDefault<From, To> | undefined | null,
  converterDefault: Converter<From, To>,
): Converter<From, To> {
  if (converter == null) {
    return converterDefault
  }
  return {
    ...toConverterTo(converter, converterDefault),
    ...toConverterFrom(converter, converterDefault),
  }
}

/** Like toConvertWithDefaultTo, but takes and gives objects with the function `to` */
export function toConverterWithDefaultTo<From, To>(
  converter: ConverterWithDefaultTo<From, To> | undefined | null,
  converterDefault: ConverterWithDefaultTo<From, To>,
): ConverterWithDefaultTo<From, To> {
  if (converter == null) {
    return converterDefault
  }
  return {
    to: (from, convertLast) =>
      converter.to(from, o => converterDefault.to(o, convertLast)),
  }
}

/** Like toConvertWithDefaultFrom, but takes and gives objects with the function `from` */
export function toConverterWithDefaultFrom<From, To>(
  converter: ConverterWithDefaultFrom<From, To> | undefined | null,
  converterDefault: ConverterWithDefaultFrom<From, To>,
): ConverterWithDefaultFrom<From, To> {
  if (converter == null) {
    return converterDefault
  }
  return {
    from: (to, convertLast) =>
      converter.from(to, o => converterDefault.from(o, convertLast)),
  }
}

/** Like toConvertWithDefaultTo, but takes and gives converters with both functions */
export function toConverterWithDefault<From, To>(
  converter: ConverterWithDefault<From, To> | undefined | null,
  converterDefault: ConverterWithDefault<From, To>,
): ConverterWithDefault<From, To> {
  if (converter == null) {
    return converterDefault
  }
  return {
    ...toConverterWithDefaultTo(converter, converterDefault),
    ...toConverterWithDefaultFrom(converter, converterDefault),
  }
}
