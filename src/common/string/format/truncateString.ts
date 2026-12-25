export type TruncateStringOptions = {
  /** Remove the start of the string instead of its end */
  fromStart?: null | boolean
  /** Add `…` at the side where code units were removed */
  appendEllipsis?: null | boolean
  /**
   * Add the number of removed code units (as counted by str.length) as `(5)`,
   * at the side where they were removed
   */
  appendTruncatedLength?: null | boolean
}

/**
 * Cuts str, so that the result has at most maxLength code units, the ellipsis and the truncated length included. If the
 * options ask for more than fits into maxLength, the result has neither of these two.
 * A null or undefined maxLength sets no limit, and a null or undefined str gives null.
 * A surrogate pair is never cut in half. Throws for a maxLength below 0 or NaN
 */
export function truncateString(
  str: string,
  maxLength: number | null | undefined,
  options?: null | TruncateStringOptions,
): string
export function truncateString(
  str: string | null | undefined,
  maxLength: number | null | undefined,
  options?: null | TruncateStringOptions,
): string | null
export function truncateString(
  str: string | null | undefined,
  maxLength: number | null | undefined,
  options?: null | TruncateStringOptions,
): string | null {
  if (str == null) {
    return null
  }
  if (maxLength == null || str.length <= maxLength) {
    return str
  }
  // The negated comparison also rejects NaN
  if (!(maxLength >= 0)) {
    throw new Error(`[truncateString] maxLength (${maxLength}) should be >= 0`)
  }
  return cutString(str, maxLength, options)
}

// Cuts a str that is longer than maxLength
function cutString(
  str: string,
  maxLength: number,
  options: null | undefined | TruncateStringOptions,
): string {
  const fromStart = options?.fromStart
  const ellipsis = options?.appendEllipsis ? '…' : ''
  // The longest tag holds str.length, because no more code units can be removed
  const tagLengthMax = options?.appendTruncatedLength
    ? String(str.length).length + '()'.length
    : 0
  const contentLength = maxLength - ellipsis.length - tagLengthMax
  if (contentLength < 0) {
    return sliceSurrogateSafe(str, maxLength, fromStart)
  }

  const content = sliceSurrogateSafe(str, contentLength, fromStart)
  const tag = tagLengthMax > 0 ? `(${str.length - content.length})` : ''
  return fromStart ? tag + ellipsis + content : content + ellipsis + tag
}

/**
 * Gives the first `length` code units of `str`, or the last ones if fromStart is true. If the cut would go through a
 * surrogate pair, it drops the whole pair, because half of it is a broken character
 */
function sliceSurrogateSafe(
  str: string,
  length: number,
  fromStart: null | undefined | boolean,
): string {
  if (fromStart) {
    // Both charCodeAt and slice round a fraction down. That is right for the length below, but here it would keep one
    // code unit too many
    const start = str.length - Math.floor(length)
    const isLowSurrogate =
      (str.charCodeAt(start) & SURROGATE_MASK) === SURROGATE_LOW
    return str.slice(isLowSurrogate ? start + 1 : start)
  }
  const isHighSurrogate =
    (str.charCodeAt(length - 1) & SURROGATE_MASK) === SURROGATE_HIGH
  return str.slice(0, isHighSurrogate ? length - 1 : length)
}

// The upper 6 bits of a code unit tell whether it is a high surrogate, the first of a pair, or a low one, the second
const SURROGATE_MASK = 0xfc00
const SURROGATE_HIGH = 0xd800
const SURROGATE_LOW = 0xdc00
