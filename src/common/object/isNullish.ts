// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- With the type argument in isNullish<string>(value), a caller makes the compiler refuse a value of another type
export function isNullish<T>(
  value: T | null | undefined,
): value is null | undefined {
  return value == null
}

export function isNotNullish<T>(
  value: T | null | undefined,
): value is NonNullable<T> {
  return value != null
}
