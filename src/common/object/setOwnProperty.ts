/**
 * Like obj[key] = value, but for the key __proto__ it creates an own property of that name in place of replacing the
 * prototype of obj
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- Callers also pass instances of classes, such as an Error. The
   type Record<string, unknown> refuses them, because they have no index signature */
export function setOwnProperty(
  obj: Record<string, any>,
  key: string,
  value: unknown,
): void {
  if (key === '__proto__') {
    Object.defineProperty(obj, key, {
      value,
      writable: true,
      enumerable: true,
      configurable: true,
    })
  } else {
    obj[key] = value
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */
