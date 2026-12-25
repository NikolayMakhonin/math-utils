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

  it('keeps three decimals of an alpha', () => {
    test('rgba(0, 0, 0, 0.075)', '#000000/7.5')
    test('rgba(0, 0, 0, 0.005)', '#000000/0.5')
    // The products with 100 are 7.000000000000001 and 28.499999999999996
    test('rgba(0, 0, 0, 0.07)', '#000000/7')
    test('rgba(0, 0, 0, 0.285)', '#000000/28.5')
    test('rgba(0, 0, 0, 0.5019607843137)', '#000000/50.2')
  })

  it('reads also spaces in place of commas, an alpha in percent, and capital letters', () => {
    test('rgb(255 0 0)', '#ff0000')
    test('rgb(255 0 0 / 0.5)', '#ff0000/50')
    test('rgb(255 0 0/7.5%)', '#ff0000/7.5')
    test('rgba(255, 0, 0, 50%)', '#ff0000/50')
    test('RGBA( 255 , 0 , 0 , 0.5 )', '#ff0000/50')
  })

  it('leaves every other text as it is', () => {
    for (const value of [
      'rgb(1, 2)',
      'rgb(1, 2, 3, 4, 5)',
      'rgb(1.5, 2, 3)',
      'rgb(-1, 2, 3)',
      'rgb(10%, 20%, 30%)',
      'rgb(var(--rgb) / 0.5)',
      'argb(1, 2, 3)',
      'hsl(0 100% 50% / 0.5)',
    ]) {
      test(value, value)
    }
  })

  it('errors', () => {
    function testError(color: string, message: string) {
      expect(() => rgbaToHex(`a ${color} b`)).toThrow(
        new Error(`[rgbaToHex] color (${color}) ${message}`),
      )
    }

    testError('rgb(256, 0, 0)', 'has a component above 255')
    testError('rgb(0, 256, 0)', 'has a component above 255')
    testError('rgb(0, 0, 300)', 'has a component above 255')
    testError('rgba(0, 0, 0, 1.5)', 'has an alpha outside 0 to 1')
    testError('rgb(0 0 0 / 101%)', 'has an alpha outside 0 to 1')
    // Malformed numbers
    testError('rgba(0, 0, 0, 0.5.5)', 'has an alpha outside 0 to 1')
    testError('rgba(0, 0, 0, .)', 'has an alpha outside 0 to 1')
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

  it('reads the last hex digits as the alpha, and gives another text for each alpha', () => {
    test('#00000080', 'rgba(0, 0, 0, 0.502)')
    test('#00000001', 'rgba(0, 0, 0, 0.004)')
    test('#00000033', 'rgba(0, 0, 0, 0.2)')
    test('#0008', 'rgba(0, 0, 0, 0.533)')
    // No two alphas give the same text
    const colors = new Set<string>()
    for (let i = 0; i < 256; i++) {
      colors.add(hexToRgba(`#000000${i.toString(16).padStart(2, '0')}`))
    }
    expect(colors.size).toBe(256)
  })

  it('reads a number after a slash as the alpha in percent', () => {
    test('#fff/50', 'rgba(255, 255, 255, 0.5)')
    test('#ABC/5', 'rgba(170, 187, 204, 0.05)')
    test('#ff0000/100', 'rgba(255, 0, 0, 1)')
    test('#ff0000/0', 'rgba(255, 0, 0, 0)')
    test('#fff/', '#fff/')
    test('#fff/50x', '#fff/50x')
    test('#fff/7.5', 'rgba(255, 255, 255, 0.075)')
    // 1.1 / 100 is 0.011000000000000001
    test('#fff/1.1', 'rgba(255, 255, 255, 0.011)')
    test('#fff/.5', 'rgba(255, 255, 255, 0.005)')
    test('#fff/.', '#fff/.')
    test('#fff/5.', 'rgba(255, 255, 255, 0.05).')
  })

  it('leaves the id of a URL as it is', () => {
    for (const value of [
      'url(#fade)',
      'url( "#fade" )',
      "url('#deadbeef')",
      'url(masks.svg#fade)',
    ]) {
      test(value, value)
    }
    test('url(#fade) #fade', 'url(#fade) rgba(255, 170, 221, 0.933)')
  })

  it('gives back the color that rgbaToHex took', () => {
    for (let i = 0; i <= 1000; i++) {
      const color = `rgba(1, 2, 3, ${i / 1000})`
      expect(hexToRgba(rgbaToHex(color))).toBe(color)
    }
  })

  it('finds every color in a text, but none that touches a letter or another digit', () => {
    test('#fffg', '#fffg')
    test('a#fff/50', 'a#fff/50')
    test(
      'a #fff/50 b #000/0 c #1234567',
      'a rgba(255, 255, 255, 0.5) b rgba(0, 0, 0, 0) c #1234567',
    )
  })

  it('errors', () => {
    function testError(color: string, message: string) {
      expect(() => hexToRgba(`a ${color} b`)).toThrow(
        new Error(`[hexToRgba] color (${color}) ${message}`),
      )
    }

    testError('#fff/101', 'has a percent outside 0 to 100')
    // A malformed number
    testError('#fff/5.5.5', 'has a percent outside 0 to 100')
    const twoAlphas = 'has an alpha both in its hex digits and after the slash'
    testError('#ffff/50', twoAlphas)
    testError('#ff0000ff/50', twoAlphas)
  })
})
