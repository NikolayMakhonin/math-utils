import type { Converter } from './types'

/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-return -- The function `from` gives
   any, as JSON.parse does, so that a caller can give the value its type without a cast */

const INDENT_SIZE = 2

/**
 * Converts a value into JSON with line breaks and indents, and JSON back into the value. The value undefined, which
 * JSON cannot hold, comes back as null
 */
export const converterJson: Converter<any, string> = {
  to: value => JSON.stringify(value ?? null, null, INDENT_SIZE),
  from: json => JSON.parse(json),
}
