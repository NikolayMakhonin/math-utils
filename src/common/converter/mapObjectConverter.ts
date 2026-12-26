import type { Converter } from './types'
import { setOwnProperty } from 'src/common/object/setOwnProperty'

/* eslint-disable @typescript-eslint/no-explicit-any -- With the type `unknown`, the converter would not fit an option
   of the type Converter<Map<string, number>, Record<string, number>> */

/** Converts a Map with text keys into an object with the same keys and values, and an object back into a Map */
export const mapObjectConverter: Converter<
  ReadonlyMap<string, unknown>,
  Record<string, any>,
  Record<string, any>,
  Map<string, any>
> = {
  to: map => {
    const obj: Record<string, unknown> = {}
    map.forEach((value, key) => {
      setOwnProperty(obj, key, value)
    })
    return obj
  },
  from: obj => {
    const map = new Map<string, unknown>()
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        map.set(key, obj[key])
      }
    }
    return map
  },
}
