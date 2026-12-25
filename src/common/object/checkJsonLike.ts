import { isPlainObject } from './isPlainObject'

/**
 * Throws for a value that JSON cannot hold exactly: an object of a class,
 * such as a Date or a Map, a function, a symbol, a bigint, NaN, Infinity,
 * or -Infinity.
 * Lets through null, undefined, a boolean, a finite number, a string, an array,
 * and a plain object, without a check of the items of an array or an object.
 * The message of the error starts with funcName in brackets
 */
export function checkJsonLike(value: unknown, funcName: string): void {
  if (
    value == null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    Number.isFinite(value) ||
    Array.isArray(value) ||
    isPlainObject(value)
  ) {
    return
  }
  throw new Error(`[${funcName}] ${describeValue(value)} is not a JSON value`)
}

function describeValue(value: unknown): string {
  if (typeof value === 'number') {
    return String(value)
  }
  if (typeof value === 'object' && value !== null) {
    // Reads the class from the prototype, because the object can have a property of its own with the name constructor
    const valueClass = Reflect.getPrototypeOf(value)?.constructor
    return typeof valueClass === 'function' && valueClass.name !== ''
      ? `an object of class ${valueClass.name}`
      : 'an object of a class without a name'
  }
  return `a ${typeof value}`
}
