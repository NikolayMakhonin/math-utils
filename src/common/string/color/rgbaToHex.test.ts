import { describe, it, expect } from 'vitest'
import { hexToRgba, rgbaToHex } from './rgbaToHex'

describe('rgbaToHex', () => {
  function test(value: string, expected: string) {
    expect(rgbaToHex(value)).toBe(expected)
  }

  it('base', () => {
    test('', '')
    test('red', 'red')
    test('rgb(255, 0, 0)', '#ff0000')
    test('rgb(0,1,2)', '#000102')
    test('rgba(255, 255, 255, 0.5)', '#ffffff/50')
    test('rgba(0, 0, 0, 0)', '#000000/0')
    test('rgba(0, 0, 0, 1)', '#000000/100')
    test('rgba(0, 0, 0, .25)', '#000000/25')
    test('a rgb(1, 2, 3) b rgba(4, 5, 6, 0.1)', 'a #010203 b #040506/10')
  })

  it('errors', () => {
    expect(() => rgbaToHex('rgb(256, 0, 0)')).toThrow(
      '[rgbaToHex] color (rgb(256, 0, 0)) has a component above 255',
    )
    expect(() => rgbaToHex('rgb(0, 0, 300)')).toThrow(
      'has a component above 255',
    )
    expect(() => rgbaToHex('rgba(0, 0, 0, 1.5)')).toThrow(
      '[rgbaToHex] color (rgba(0, 0, 0, 1.5)) has an alpha (1.5) outside 0 to 1',
    )
    expect(() => rgbaToHex('rgba(0, 0, 0, 0.5.5)')).toThrow('alpha (0.5.5)')
    expect(() => rgbaToHex('rgba(0, 0, 0, .)')).toThrow('alpha (.)')
  })
})

describe('hexToRgba', () => {
  function test(value: string, expected: string) {
    expect(hexToRgba(value)).toBe(expected)
  }

  it('base', () => {
    test('', '')
    test('red', 'red')
    test('#', '#')
    test('#ff', '#ff')
    test('#fff', '#fff')
    test('#FFF', '#FFF')
    test('#ffff', 'rgba(255, 255, 255, 1)')
    test('#f00f', 'rgba(255, 0, 0, 1)')
    test('#ff0000', '#ff0000')
    test('#1234567', '#1234567')
    test('#ff000000', 'rgba(255, 0, 0, 0)')
    test('#ff0000ff', 'rgba(255, 0, 0, 1)')
    test('#123456789', '#123456789')
  })

  it('alpha digits', () => {
    test('#00000080', 'rgba(0, 0, 0, 0.5019607843137)')
    test('#00000001', 'rgba(0, 0, 0, 0.003921568627451)')
    test('#00000033', 'rgba(0, 0, 0, 0.2)')
    test('#0008', 'rgba(0, 0, 0, 0.5333333333333)')
  })

  it('alpha suffix', () => {
    test('#fff/50', 'rgba(255, 255, 255, 0.5)')
    test('#ABC/5', 'rgba(170, 187, 204, 0.05)')
    test('#ff0000/100', 'rgba(255, 0, 0, 1)')
    test('#ff0000/0', 'rgba(255, 0, 0, 0)')
    test('#fff/', '#fff/')
    test('#fff/50x', '#fff/50x')
  })

  it('boundaries', () => {
    test('#fffg', '#fffg')
    test('a#fff/50', 'argba(255, 255, 255, 0.5)')
    test(
      'a #fff/50 b #000/0 c #1234567',
      'a rgba(255, 255, 255, 0.5) b rgba(0, 0, 0, 0) c #1234567',
    )
  })

  it('errors', () => {
    expect(() => hexToRgba('#fff/101')).toThrow(
      '[hexToRgba] color (#fff/101) has an alpha (101) above 100',
    )
    expect(() => hexToRgba('#ffff/50')).toThrow(
      '[hexToRgba] color (#ffff/50) has an alpha both in its hex digits and after the slash',
    )
    expect(() => hexToRgba('#ff0000ff/50')).toThrow('both in its hex digits')
  })
})
