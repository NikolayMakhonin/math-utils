import { describe, it, expect, expectTypeOf } from 'vitest'
import { getEnumValues } from './getEnumValues'

// The objects that TypeScript emits for enums, where a numeric member also maps its value back to its name. The test
// writes them out, because erasableSyntaxOnly of tsconfig.new.json rejects the syntax of enum
const NumericEnum = { A: 0, '0': 'A', B: 1, '1': 'B', C: 2, '2': 'C' }
const FractionalEnum = { A: -1, '-1': 'A', B: 1.5, '1.5': 'B' }
const StringEnum = { A: 'a', B: 'b' }
const MixedEnum = { A: 1, '1': 'A', B: 'A' }

describe('getEnumValues', () => {
  function test(enumObject: Record<string, unknown>, expected: unknown[]) {
    expect(getEnumValues(enumObject)).toEqual(expected)
  }

  it('base', () => {
    test({}, [])
    test({ a: 1 }, [1])
    test({ x: 'y', y: 5 }, ['y', 5])
    test({ '0': 'a', a: 1 }, ['a', 1])
    // A reverse mapping maps a number back to a name, so values that name each other are no reverse mapping
    test({ '5': 7, '7': 5 }, [7, 5])
    test({ a: 'b', b: 'a' }, ['b', 'a'])
    test(NumericEnum, [0, 1, 2])
    test(FractionalEnum, [-1, 1.5])
    test(StringEnum, ['a', 'b'])
    test(MixedEnum, [1, 'A'])
  })

  it('gives only the values for which filter returns true, and passes no name of a numeric enum to filter', () => {
    const filterInputs: unknown[] = []
    expect(
      getEnumValues(NumericEnum, {
        filter: value => {
          filterInputs.push(value)
          return value !== NumericEnum.A
        },
      }),
    ).toEqual([1, 2])
    expect(filterInputs).toEqual([0, 1, 2])
    expect(getEnumValues(StringEnum, { filter: () => false })).toEqual([])
  })

  it('takes an object whose type is an interface', () => {
    // An object typed by an interface does not fit Record<string, unknown>, while one typed by a type alias does,
    // because TypeScript assumes an index signature only for a type alias
    interface Levels {
      low: 1
      high: 2
    }
    const levels: Levels = { low: 1, high: 2 }
    const values = getEnumValues(levels)
    expectTypeOf(values).toEqualTypeOf<(1 | 2)[]>()
    expect(values).toEqual([1, 2])
  })
})
