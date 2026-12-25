import { gzipSync } from 'fflate'

export type CompressLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

export type CompressGzipOptions = {
  /**
   * Level 0 stores the data without compression. The levels 1 to 9 compress it. A higher level takes longer and often
   * gives a smaller result. For example, 1 MB of JSON became 213 kB in 20 ms at level 1, 161 kB in 35 ms at level 6,
   * and 160 kB in 43 ms at level 9, measured on one computer in Node.js 22
   */
  level: CompressLevel
}

/**
 * Like gzipSync of the Node.js module zlib, but works in browsers too. Equal data gives equal bytes at the same level,
 * because the result holds no time of the compression
 */
export function compressGzip(
  data: Uint8Array,
  options: CompressGzipOptions,
): Uint8Array {
  // Without mtime: 0, the gzip header gets the current time,
  // so equal data compressed at different times gets different bytes
  return gzipSync(data, { level: options.level, mtime: 0 })
}
