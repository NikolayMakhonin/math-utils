import { type Converter } from './types'
import { converterStringToBuffer } from './converterStringToBuffer'
import { converterJson } from './converterJson'

/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-return -- The function `from` gives
   any, as JSON.parse does, so that a caller can give the value its type without a cast */

/** Like converterJson, but it gives and takes the JSON as UTF-8 bytes */
export const converterJsonBuffer: Converter<any, Uint8Array> = {
  to: value => converterStringToBuffer.to(converterJson.to(value)),
  from: bytes => converterJson.from(converterStringToBuffer.from(bytes)),
}
