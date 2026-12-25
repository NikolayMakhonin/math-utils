/* eslint-disable @typescript-eslint/no-magic-numbers -- The numbers below are the counts and the places of hex digits,
   two for a byte of 0 to 255 in radix 16, and the powers of 10 of percents and decimals */
/* eslint-disable prefer-named-capture-group -- Named groups make an object for each match. With them, a value with
   colors took 56 to 79% more time */
/* eslint-disable require-unicode-regexp -- With the flag u beside i, a long value without colors took 14 to 34 times as
   long */

/**
 * Replaces each rgb() and rgba() color in a CSS value by a form that is easier to read and to edit: its hex digits, and
 * its alpha as a percent after a slash, so rgba(255, 0, 0, 0.5) becomes #ff0000/50. An alpha keeps three decimals.
 * hexToRgba turns the result back into CSS.
 * A color whose components are no whole numbers, such as percents or var(), stays as it is, like any other text.
 * Throws for a component above 255 and for an alpha outside 0 to 1
 */
export function rgbaToHex(value: string): string {
  return value.replace(RGB_COLOR, rgbColorToHex)
}

const RGB_COLOR =
  /\brgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)/gi

function rgbColorToHex(
  color: string,
  red: string,
  green: string,
  blue: string,
  alpha?: string,
): string {
  const hex = `#${componentToHex(red, color)}${componentToHex(green, color)}${componentToHex(blue, color)}`
  if (alpha == null) {
    return hex
  }
  const percent = alpha.endsWith('%')
    ? Number(alpha.slice(0, -1))
    : Number(alpha) * 100
  // The negated comparison also rejects NaN, which Number gives for a malformed number, such as 0.5.5
  if (!(percent <= 100)) {
    throw new Error(`[rgbaToHex] color (${color}) has an alpha outside 0 to 1`)
  }
  // One decimal of the percent keeps an alpha of three decimals, such as 0.075
  return `${hex}/${Math.round(percent * 10) / 10}`
}

function componentToHex(component: string, color: string): string {
  const byte = Number(component)
  if (byte > 255) {
    throw new Error(`[rgbaToHex] color (${color}) has a component above 255`)
  }
  return byte.toString(16).padStart(2, '0')
}

/**
 * Replaces each hex color with an alpha in a CSS value by rgba(): #ff0000/50, the form that rgbaToHex gives, by
 * rgba(255, 0, 0, 0.5), and also #f008 and #ff000080, whose last digits are the alpha. The alpha gets up to three
 * decimals. Every other text stays as it is, a hex color without an alpha included.
 * Throws for a percent outside 0 to 100 and for a color with both kinds of alpha
 */
export function hexToRgba(value: string): string {
  return value.replace(HEX_COLOR, hexColorToRgba)
}

// The id in a link, such as url(#fade) or url(masks.svg#fade), can read as hex digits, but is no color. So the first
// alternative takes the # right after url( out of the search, and \B leaves out a # after a letter
const HEX_COLOR =
  // eslint-disable-next-line sonarjs/regex-complexity -- Most of it are the counts of digits of a color, which conditions in the function would check in more code
  /url\(\s*["']?#|\B#([a-f\d]{8}|[a-f\d]{6}|[a-f\d]{3,4})(?:\/([\d.]*\d))?\b/gi

function hexColorToRgba(
  match: string,
  digits?: string,
  percent?: string,
): string {
  if (digits == null) {
    return match
  }
  const hasAlphaDigits = digits.length === 4 || digits.length === 8
  if (percent == null && !hasAlphaDigits) {
    return match
  }
  if (percent != null && hasAlphaDigits) {
    throw new Error(
      `[hexToRgba] color (${match}) has an alpha both in its hex digits and after the slash`,
    )
  }
  // CSS reads #abc as #aabbcc
  const hex = digits.length <= 4 ? digits.replace(/./gu, '$&$&') : digits
  const alpha =
    percent == null ? hexToByte(hex, 6) / 255 : Number(percent) / 100
  // The negated comparison also rejects NaN, which Number gives for a malformed number, such as 5.5.5
  if (!(alpha <= 1)) {
    throw new Error(
      `[hexToRgba] color (${match}) has a percent outside 0 to 100`,
    )
  }
  // Three decimals tell all alphas of two hex digits apart, because these are steps of 1 / 255
  const alphaRounded = Math.round(alpha * 1000) / 1000
  return `rgba(${hexToByte(hex, 0)}, ${hexToByte(hex, 2)}, ${hexToByte(hex, 4)}, ${alphaRounded})`
}

function hexToByte(hex: string, start: number): number {
  return parseInt(hex.slice(start, start + 2), 16)
}
