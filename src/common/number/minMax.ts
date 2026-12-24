/** Like Math.min for two numbers, but leaves out a null or undefined one, so the result is the other. Throws for NaN */
export function min(a: number, b: number | null | undefined): number
export function min(a: number | null | undefined, b: number): number
export function min(
  a: number | null | undefined,
  b: number | null | undefined,
): number | null | undefined
export function min(
  a: number | null | undefined,
  b: number | null | undefined,
): number | null | undefined {
  // The result is NaN when a or b is NaN
  const result = a == null ? b : b == null ? a : Math.min(a, b)
  if (Number.isNaN(result)) {
    throw new Error(`[min] a (${a}) and b (${b}) should not be NaN`)
  }
  return result
}

/** Like Math.max for two numbers, but leaves out a null or undefined one, so the result is the other. Throws for NaN */
export function max(a: number, b: number | null | undefined): number
export function max(a: number | null | undefined, b: number): number
export function max(
  a: number | null | undefined,
  b: number | null | undefined,
): number | null | undefined
export function max(
  a: number | null | undefined,
  b: number | null | undefined,
): number | null | undefined {
  // The result is NaN when a or b is NaN
  const result = a == null ? b : b == null ? a : Math.max(a, b)
  if (Number.isNaN(result)) {
    throw new Error(`[max] a (${a}) and b (${b}) should not be NaN`)
  }
  return result
}

/**
 * Limits value to the range from min to max, where a null or undefined bound sets no limit.
 * For a null or undefined value it returns min, or max when min is missing too.
 * Throws for NaN and for a min above max
 */
export function minMax(
  value: number,
  min: number | null | undefined,
  max: number | null | undefined,
): number
export function minMax(
  value: number | null | undefined,
  min: number,
  max: number | null | undefined,
): number
export function minMax(
  value: number | null | undefined,
  min: number | null | undefined,
  max: number,
): number
export function minMax(
  value: number | null | undefined,
  min: number | null | undefined,
  max: number | null | undefined,
): number | null | undefined
export function minMax(
  value: number | null | undefined,
  _min: number | null | undefined,
  _max: number | null | undefined,
): number | null | undefined {
  const lower = _min ?? -Infinity
  const upper = _max ?? Infinity
  // The negated comparison also rejects NaN
  if (!(lower <= upper)) {
    throw new Error(`[minMax] min (${_min}) should be <= max (${_max})`)
  }
  if (value == null) {
    return _min ?? _max
  }
  if (Number.isNaN(value)) {
    throw new Error('[minMax] value should not be NaN')
  }
  return Math.min(Math.max(value, lower), upper)
}
