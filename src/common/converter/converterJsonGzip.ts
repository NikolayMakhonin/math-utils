import { type ConverterAsync } from './types'
import { converterJsonBuffer } from './converterJsonBuffer'
import { createConverterBufferToGzip } from './converterBufferToGzip'
import { type CompressGzipOptions } from 'src/common/gzip/compressGzip'

/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-return -- The function `from` gives
   any, as JSON.parse does, so that a caller can give the value its type without a cast */

/**
 * Creates a converter like converterJsonBuffer, but it gives and takes the bytes compressed by gzip. Without options,
 * the bytes are not compressed
 */
export function createConverterJsonGzip(
  options: CompressGzipOptions | null | undefined,
): ConverterAsync<any, Uint8Array> {
  const converterBufferToGzip = createConverterBufferToGzip(options)
  return {
    to: value => converterBufferToGzip.to(converterJsonBuffer.to(value)),
    from: async bytes =>
      converterJsonBuffer.from(await converterBufferToGzip.from(bytes)),
  }
}
