import { type ConverterAsync } from './types'
import { converterErrorToBuffer } from './converterErrorToBuffer'
import { createConverterBufferToGzip } from './converterBufferToGzip'
import { type CompressGzipOptions } from 'src/common/gzip/compressGzip'

/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-return -- Code can throw any value, and
   a caller can read the message of an error without a cast */

/**
 * Creates a converter like converterErrorToBuffer, but it gives and takes the bytes compressed by gzip. Without options,
 * the bytes are not compressed
 */
export function createConverterErrorToGzip(
  options: CompressGzipOptions | null | undefined,
): ConverterAsync<any, Uint8Array> {
  const converterBufferToGzip = createConverterBufferToGzip(options)
  return {
    to: thrown => converterBufferToGzip.to(converterErrorToBuffer.to(thrown)),
    from: async bytes =>
      converterErrorToBuffer.from(await converterBufferToGzip.from(bytes)),
  }
}
