import { describe, it, expect } from 'vitest'
import {
  toConverter,
  toConverterFrom,
  toConverterTo,
  toConverterWithDefault,
  toConverterWithDefaultFrom,
  toConverterWithDefaultTo,
  toConvertFrom,
  toConvertTo,
  toConvertWithDefaultFrom,
  toConvertWithDefaultTo,
  toCorrect,
  toCorrectWithDefault,
} from './helpers'

type Convert = (value: string) => string

// Each conversion adds its name to the text, so the result shows which ones have run and in which order

function convertLast(value: string): string {
  return `${value} last`
}

function convertDefault(value: string): string {
  return `${value} default`
}

function convertDefaultAfterLast(value: string, convert: Convert): string {
  return `${convert(value)} default`
}

function convertOwn(value: string, convert: Convert): string {
  return `${convert(value)} own`
}

// The functions of these converters read a field of their object, so a helper that calls them without it fails the test

class ConverterDefault {
  readonly name = 'default'
  to(value: string): string {
    return `${value} to-${this.name}`
  }
  from(value: string): string {
    return `${value} from-${this.name}`
  }
}

class ConverterWithDefault {
  readonly name: string
  constructor(name: string) {
    this.name = name
  }
  to(value: string, convert: Convert): string {
    return `${convert(value)} to-${this.name}`
  }
  from(value: string, convert: Convert): string {
    return `${convert(value)} from-${this.name}`
  }
}

describe('converter helpers', () => {
  it('toConvertTo, toConvertFrom, toCorrect', () => {
    const functions = [
      toConvertTo<string, string>,
      toConvertFrom<string, string>,
      toCorrect<string>,
    ]
    for (const join of functions) {
      expect(join(null, convertDefault)).toBe(convertDefault)
      expect(join(undefined, convertDefault)).toBe(convertDefault)
      expect(join(convertOwn, convertDefault)('a')).toBe('a default own')

      // The index that `map` adds must not reach the default conversion
      const convertItems = join(
        (value, convert) => value.split(',').map(convert).join(','),
        (value: string, index?: number) => `${value}${index ?? ''}`,
      )
      expect(convertItems('a,b')).toBe('a,b')
    }
  })

  it('toConvertWithDefaultTo, toConvertWithDefaultFrom, toCorrectWithDefault', () => {
    const functions = [
      toConvertWithDefaultTo<string, string>,
      toConvertWithDefaultFrom<string, string>,
      toCorrectWithDefault<string>,
    ]
    for (const join of functions) {
      expect(join(null, convertDefaultAfterLast)).toBe(convertDefaultAfterLast)
      expect(join(undefined, convertDefaultAfterLast)).toBe(
        convertDefaultAfterLast,
      )
      expect(join(convertOwn, convertDefaultAfterLast)('a', convertLast)).toBe(
        'a last default own',
      )
    }
  })

  it('toConverterTo, toConverterFrom, toConverter', () => {
    const converterDefault = new ConverterDefault()
    for (const join of [toConverterTo, toConverterFrom, toConverter]) {
      expect(join(null, converterDefault)).toBe(converterDefault)
      expect(join(undefined, converterDefault)).toBe(converterDefault)
    }

    const converterOwn = new ConverterWithDefault('own')
    const converter = toConverter(converterOwn, converterDefault)
    const { to } = toConverterTo(converterOwn, converterDefault)
    expect(converter.to('a')).toBe('a to-default to-own')
    expect(to('a')).toBe('a to-default to-own')
    const { from } = toConverterFrom(converterOwn, converterDefault)
    expect(converter.from('a')).toBe('a from-default from-own')
    expect(from('a')).toBe('a from-default from-own')
  })

  it('toConverterWithDefaultTo, toConverterWithDefaultFrom, toConverterWithDefault', () => {
    const converterDefault = new ConverterWithDefault('default')
    const functions = [
      toConverterWithDefaultTo,
      toConverterWithDefaultFrom,
      toConverterWithDefault,
    ]
    for (const join of functions) {
      expect(join(null, converterDefault)).toBe(converterDefault)
      expect(join(undefined, converterDefault)).toBe(converterDefault)
    }

    const converterOwn = new ConverterWithDefault('own')
    const converter = toConverterWithDefault(converterOwn, converterDefault)
    const { to } = toConverterWithDefaultTo(converterOwn, converterDefault)
    expect(converter.to('a', convertLast)).toBe('a last to-default to-own')
    expect(to('a', convertLast)).toBe('a last to-default to-own')
    const { from } = toConverterWithDefaultFrom(converterOwn, converterDefault)
    expect(converter.from('a', convertLast)).toBe(
      'a last from-default from-own',
    )
    expect(from('a', convertLast)).toBe('a last from-default from-own')
  })
})
