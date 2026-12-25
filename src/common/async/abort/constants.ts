import { AbortError } from '@flemist/abort-controller-fast'

/**
 * A handler for the method catch of a promise. It drops an AbortError of @flemist/abort-controller-fast, and throws
 * every other error again, also the AbortError of the platform, such as that of an aborted fetch
 */
// eslint-disable-next-line func-style -- It is a constant that callers pass to the method catch. Its name also stands in stack traces, as that of a function declaration does
export const SUPPRESS_ABORT_ERROR = (error: unknown) => {
  if (error instanceof AbortError) {
    return
  }
  throw error
}
