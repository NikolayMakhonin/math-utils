/**
 * Replaces each run of slashes and backslashes in a path with one forward slash, on every platform. Unlike
 * path.normalize, it leaves the segments . and .. as they are.
 * Do not use it on a UNC path. It turns `\\server\share` into `/server/share`, which does not lead to the server
 */
export function pathNormalize(filePath: string): string {
  // The two checks by includes skip replacements that would change nothing. Without them, this function took 2.1 to 2.3
  // times as long on a path of POSIX, and 36% longer on a path of Windows, in Node.js
  const pathSlashes = filePath.includes('\\')
    ? filePath.replaceAll('\\', '/')
    : filePath
  return pathSlashes.includes('//')
    ? pathSlashes.replace(SLASH_RUNS, '/')
    : pathSlashes
}

const SLASH_RUNS = /\/{2,}/gu
