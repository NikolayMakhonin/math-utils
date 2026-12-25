import type { EnumOf, Obj } from 'src/common/types/common'

/**
 * Like Object.values, but without the reverse mapping entries
 * of numeric TypeScript enums
 */
export function getEnumValues<EnumType extends Obj>(
  enumObject: EnumType,
  options?: null | GetEnumValuesOptions<EnumType>,
): EnumOf<EnumType>[] {
  const filter = options?.filter
  const values: EnumOf<EnumType>[] = []
  // Object.keys and not for...in with a check of own keys. On enums of 8 members in Node.js 22, a call took 50 to 500 ns
  // less with Object.keys when the calls got many different enums, and about 65 ns more when all of them got the same
  // enum. The cast gives the keys the type that for...in gives them
  const keys = Object.keys(enumObject) as Extract<keyof EnumType, string>[]
  for (let i = 0, len = keys.length; i < len; i++) {
    const key = keys[i]
    const value = enumObject[key]
    const valueOfName =
      typeof value === 'string' ? enumObject[value] : undefined
    // Numeric TypeScript enums contain reverse mapping entries: E[E.A = 0] = 'A'
    const isReverseMapping =
      typeof valueOfName === 'number' && String(valueOfName) === key
    if (!isReverseMapping && (!filter || filter(value))) {
      values.push(value)
    }
  }
  return values
}

export type GetEnumValuesOptions<EnumType> = {
  filter?: null | ((value: EnumOf<EnumType>) => boolean)
}
