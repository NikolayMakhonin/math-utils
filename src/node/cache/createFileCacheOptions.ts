import {
  createConverterErrorToGzip,
  createConverterJsonGzip,
  type ConverterAsync,
  type ConvertToAsync,
} from 'src/common/converter'
import { getHashKey } from 'src/common/cache/getHashKey'
import { FileStorage } from './FileStorage'
import type { CacheOptions } from 'src/common/cache/Cache'
import { createConverterSubPath } from './createConverterSubPath'
import { FileStatStorage } from './FileStatStorage'
import type { CacheStat, NumberRange } from '../../common'
import type { CompressGzipOptions } from 'src/common/gzip/compressGzip'

export function createFileCacheOptions<Input, Value>(options: {
  dir: string
  /**
   * The folder of the temporary files, which must be on the device of dir.
   * A file is written there first and then renamed into dir,
   * which fails with EXDEV between devices.
   * Several caches can share one tmpDir
   */
  tmpDir: string
  totalSize?: null | NumberRange
  converterInput?: null | ConvertToAsync<Input, string>
  converterValue?: null | ConverterAsync<Value, Uint8Array>
  /**
   * If true, the cache also keeps an error that the function throws, and later calls with the same input throw it.
   * This error has the same name, message, stack, cause, and other own enumerable properties. An AbortError,
   * a TimeoutError, a WorkerError, and an AggregateError with its errors keep their class, and any other error is
   * a plain Error. So check its name and not its class.
   * Default: false
   */
  cacheErrors?: null | boolean
  isExpired?: null | ((stat: CacheStat) => boolean)
  compressOptions?: null | CompressGzipOptions
}): CacheOptions<
  Input,
  Value,
  any,
  CacheStat,
  string,
  Uint8Array,
  Uint8Array,
  CacheStat
> {
  const storageValue = new FileStorage({
    dir: options.dir,
    tmpDir: options.tmpDir,
    converterSubPath: createConverterSubPath({ suffix: '.value' }),
  })
  const storageError = options.cacheErrors
    ? new FileStorage({
        dir: options.dir,
        tmpDir: options.tmpDir,
        converterSubPath: createConverterSubPath({ suffix: '.error' }),
      })
    : null
  const compressOptions = options.compressOptions
  return {
    converterInput: options.converterInput ?? getHashKey,
    converterValue:
      options.converterValue ?? createConverterJsonGzip(compressOptions),
    converterError: createConverterErrorToGzip(compressOptions),
    totalSize: options.totalSize,
    getSize: {
      value: value => value.byteLength,
      error: error => error.byteLength,
      stat: () => 0,
    },
    isExpired: options.isExpired,
    storages: {
      value: storageValue,
      error: storageError,
      stat: new FileStatStorage({
        storages: {
          value: storageValue,
          error: storageError,
        },
      }),
    },
  }
}
