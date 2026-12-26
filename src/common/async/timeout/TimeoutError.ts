/** The error of an operation that did not end within its timeout */
export class TimeoutError extends Error {
  override readonly name = 'TimeoutError'
}
