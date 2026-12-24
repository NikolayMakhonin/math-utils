// Это нужно было для кастомного редактора тем оформления,
// нужно ли это сейчас?
export function rgbaToHex(value: string) {
  return value.replace(
    /\brgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/g,
    (match, r, g, b, a) => {
      // The hex form holds a component of 0 to 255 and an alpha of 0 to 1
      if (+r > 255 || +g > 255 || +b > 255) {
        throw new Error(
          `[rgbaToHex] color (${match}) has a component above 255`,
        )
      }
      let hex = `#${(+r).toString(16).padStart(2, '0')}${(+g).toString(16).padStart(2, '0')}${(+b).toString(16).padStart(2, '0')}`
      if (a != null) {
        const alpha = Number(a)
        // The negated comparison also rejects NaN,
        // which Number gives for a malformed number, such as 0.5.5
        if (!(alpha <= 1)) {
          throw new Error(
            `[rgbaToHex] color (${match}) has an alpha (${a}) outside 0 to 1`,
          )
        }
        hex += '/' + Math.round(alpha * 100)
      }
      return hex
    },
  )
}

export function hexToRgba(value: string) {
  return value.replace(
    /#([a-f\d]{8}|[a-f\d]{6}|[a-f\d]{3,4})(?:\/(\d+))?\b/gi,
    (match, hex, alpha) => {
      if ((hex.length === 3 || hex.length === 6) && alpha == null) {
        return match
      }
      let r: number
      let g: number
      let b: number
      let a: number | null = null
      if (hex.length === 3 || hex.length === 4) {
        r = parseInt(hex[0] + hex[0], 16)
        g = parseInt(hex[1] + hex[1], 16)
        b = parseInt(hex[2] + hex[2], 16)
        if (hex.length === 4) {
          a = hexToAlpha(hex[3] + hex[3])
        }
      } else {
        r = parseInt(hex.slice(0, 2), 16)
        g = parseInt(hex.slice(2, 4), 16)
        b = parseInt(hex.slice(4, 6), 16)
        if (hex.length === 8) {
          a = hexToAlpha(hex.slice(6, 8))
        }
      }
      if (alpha != null) {
        // A color of 4 or 8 hex digits holds its alpha in them already
        if (a != null) {
          throw new Error(
            `[hexToRgba] color (${match}) has an alpha both in its hex digits and after the slash`,
          )
        }
        const percent = parseInt(alpha)
        if (percent > 100) {
          throw new Error(
            `[hexToRgba] color (${match}) has an alpha (${alpha}) above 100`,
          )
        }
        a = percent / 100
      }
      return `rgba(${r}, ${g}, ${b}, ${a})`
    },
  )
}

/** The alpha that two hex digits hold, rounded to 13 significant digits, such as 0.5019607843137 for 80 */
function hexToAlpha(hex: string): number {
  return Number((parseInt(hex, 16) / 255).toPrecision(13))
}
