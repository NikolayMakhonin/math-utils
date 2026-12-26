import type { Converter } from './types'

let textEncoder: TextEncoder | null = null
let textDecoder: TextDecoder | null = null

/**
 * Converts a text into its UTF-8 bytes, and these bytes back into the text. The function `from` throws for bytes that
 * are not valid UTF-8. A half of a surrogate pair without its other half has no form in UTF-8, so it comes back as U+FFFD
 */
export const converterStringToBuffer: Converter<string, Uint8Array> = {
  to: text => {
    textEncoder ??= new TextEncoder()
    return textEncoder.encode(text)
  },
  from: bytes => {
    // With fatal, invalid UTF-8 throws instead of turning into U+FFFD.
    // With ignoreBOM, a leading BOM stays instead of being removed.
    // Without these options, from() would silently return a changed string
    textDecoder ??= new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
    return textDecoder.decode(bytes)
  },
}
