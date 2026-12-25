import { gunzipSync } from 'fflate'

/**
 * Whether the data starts with the two bytes with which every gzip file starts. It checks nothing else, so true does
 * not mean that the file is whole
 */
export function isGzipCompressed(data: Uint8Array): boolean {
  // eslint-disable-next-line @typescript-eslint/no-magic-numbers -- RFC 1952 sets these two bytes for the start of every gzip file
  return data[0] === 0x1f && data[1] === 0x8b
}

/**
 * Decompresses the result of compressGzip, in Node.js and in browsers. Use it for no other gzip data. If several gzip
 * files are joined into one, if other bytes follow the file, or if bytes inside it are changed, it can give a wrong
 * result without an error. It always throws for data that is cut short, and for data that does not begin like a gzip
 * file
 */
export function decompressGzip(data: Uint8Array): Uint8Array {
  // If a cut has left no compressed data, gunzipSync gives an array of zeros without an error
  if (data.length <= HEADER_AND_TRAILER_LENGTH) {
    throw new Error(
      `[decompressGzip] data of ${data.length} bytes is too short for a gzip file`,
    )
  }
  // The function gunzipSync of fflate decompresses the first gzip file alone, cuts its result to the length in the last
  // 4 bytes of the data, and checks no checksum. The streaming class Gunzip of fflate reads gzip files joined one after
  // another, but a decompression through it took 9.3 to 10.4 times as long on files of 100 bytes
  return gunzipSync(data)
}

// A gzip file of compressGzip has 10 bytes before its compressed data and 8 bytes after it
const HEADER_AND_TRAILER_LENGTH = 18
