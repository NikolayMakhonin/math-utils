import { type ConverterAsync } from './types'
import {
  compressGzip,
  type CompressGzipOptions,
} from 'src/common/gzip/compressGzip'
import { decompressGzip } from 'src/common/gzip/decompressGzip'

/**
 * Creates a converter that compresses bytes by gzip and decompresses them. Without options, the converter changes
 * nothing: both functions give the bytes that they get
 */
export function createConverterBufferToGzip(
  options: CompressGzipOptions | null | undefined,
): ConverterAsync<Uint8Array, Uint8Array> {
  if (options == null) {
    return { to: o => o, from: o => o }
  }
  return {
    to: bytes => compressGzip(bytes, options),
    from: bytes => decompressGzip(bytes),
  }
}
