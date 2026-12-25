import { describe, it, expect } from 'vitest'
import {
  urlGetBoolean,
  urlGetFloat,
  urlGetInt,
  urlGetParams,
  urlGetString,
  urlGetStrings,
  urlParamToBoolean,
  urlParamToFloat,
  urlParamToInt,
} from './urlGet'

describe('urlGet', () => {
  it('urlGetParams', () => {
    const params = new URLSearchParams('a=1')
    expect(urlGetParams(params)).toBe(params)
    const url = new URL('https://example.test/?a=1')
    expect(urlGetParams(url)).toBe(url.searchParams)
    expect(urlGetParams('https://example.test/?a=1').get('a')).toBe('1')
    // The text of the error depends on the browser
    expect(() => urlGetParams('?a=1')).toThrow(TypeError)
    expect(() => urlGetParams('')).toThrow(TypeError)
  })

  it('urlParamToBoolean', () => {
    function test(
      paramValue: string | null | undefined,
      expected: boolean | null,
    ) {
      expect(urlParamToBoolean(paramValue)).toBe(expected)
    }
    test(undefined, null)
    test(null, null)
    test('', null)
    test('true', true)
    test('1', true)
    test('yes', true)
    test('false', false)
    test('0', false)
    test('no', false)
    test(' TRUE ', true)
    test(' No ', false)
    test('x', null)
    test('10', null)
  })

  it('urlParamToInt', () => {
    function test(
      paramValue: string | null | undefined,
      expected: number | null,
    ) {
      expect(urlParamToInt(paramValue)).toBe(expected)
    }
    test(undefined, null)
    test(null, null)
    test('0', 0)
    test(' 12 ', 12)
    test('-12', -12)
    test('1e3', 1000)
    test('x', null)
    // A text other than an integer gives null, never the integer at its start
    test('', null)
    test(' ', null)
    test('1.5', null)
    test('12abc', null)
    // Number rounds an integer outside the safe integers
    test('9007199254740991', 9007199254740991)
    test('9007199254740993', null)
  })

  it('urlParamToFloat', () => {
    function test(
      paramValue: string | null | undefined,
      expected: number | null,
    ) {
      expect(urlParamToFloat(paramValue)).toBe(expected)
    }
    test(undefined, null)
    test(null, null)
    test('0', 0)
    test(' 1.5 ', 1.5)
    test('-0.5', -0.5)
    test('1e-3', 0.001)
    test('x', null)
    // A text other than a number gives null, never the number at its start
    test('', null)
    test(' ', null)
    test('1,5', null)
    // Number reads a number that is too large for it as Infinity
    test('1e1000', null)
    test('-1e1000', null)
    test('Infinity', null)
  })

  it('urlGet', () => {
    const url = 'https://example.test/?some-name=x&flag=yes&count=5&rate=0.5'
    expect(urlGetString('absent', url)).toBeNull()
    expect(urlGetString('absent', url, { looseNames: true })).toBeNull()
    expect(urlGetString('SomeName', url)).toBeNull()
    // With looseNames, names are compared ignoring case and every character
    // other than letters, digits, and _, so SomeName finds some-name
    expect(urlGetString('SomeName', url, { looseNames: true })).toBe('x')
    expect(urlGetString('Some_Name', url, { looseNames: true })).toBeNull()
    // Letters outside ASCII count, so a Cyrillic name finds its own param
    expect(
      urlGetString('язык', 'https://example.test/?режим=a&язык=ru', {
        looseNames: true,
      }),
    ).toBe('ru')
    // Without strict, a value that the getter cannot read gives null
    expect(urlGetBoolean('some-name', url)).toBeNull()
    expect(urlGetInt('some-name', url)).toBeNull()
    expect(urlGetFloat('some-name', url)).toBeNull()
    // Strict changes nothing where the value fits and where the name is absent
    for (const strict of [false, true]) {
      expect(urlGetString('flag', url, { strict })).toBe('yes')
      expect(urlGetBoolean('flag', url, { strict })).toBe(true)
      expect(urlGetInt('count', url, { strict })).toBe(5)
      expect(urlGetFloat('rate', url, { strict })).toBe(0.5)
      expect(urlGetString('absent', url, { strict })).toBeNull()
      expect(urlGetBoolean('absent', url, { strict })).toBeNull()
      expect(urlGetInt('absent', url, { strict })).toBeNull()
      expect(urlGetFloat('absent', url, { strict })).toBeNull()
    }
  })

  it('for a name that the URL sets several times, urlGetStrings gives all values, and urlGetString the last one', () => {
    const url = 'https://example.test/?a=1&b=2&a=3&A=4'
    expect(urlGetStrings('absent', url)).toBeNull()
    expect(urlGetStrings('b', url)).toEqual(['2'])
    expect(urlGetStrings('a', url)).toEqual(['1', '3'])
    expect(urlGetStrings('a', url, { looseNames: true })).toEqual([
      '1',
      '3',
      '4',
    ])
    // A person who adds a param again expects the value typed last to apply
    expect(urlGetString('a', url)).toBe('3')
    expect(urlGetString('a', url, { looseNames: true })).toBe('4')
  })

  it('errors', () => {
    const url = 'https://example.test/?a=1&a=2&flag=x&count=1.5&rate=x&B=1&b=2'
    function test(func: () => unknown, message: string) {
      expect(func).toThrow(new Error(message))
    }
    test(
      () => urlGetString('a', url, { strict: true }),
      '[urlGetString] the URL sets the param (a) 2 times',
    )
    test(
      () => urlGetString('b', url, { looseNames: true, strict: true }),
      '[urlGetString] the URL sets the param (b) 2 times',
    )
    test(
      () => urlGetBoolean('flag', url, { strict: true }),
      '[urlGetBoolean] the param (flag) has the value (x), which is no boolean',
    )
    test(
      () => urlGetInt('count', url, { strict: true }),
      '[urlGetInt] the param (count) has the value (1.5), which is no safe integer',
    )
    test(
      () => urlGetFloat('rate', url, { strict: true }),
      '[urlGetFloat] the param (rate) has the value (x), which is no number',
    )
  })
})
