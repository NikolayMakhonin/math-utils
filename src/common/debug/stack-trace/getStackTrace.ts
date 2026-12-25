/**
 * Gives the stack trace of the code that calls it, like new Error().stack, but without the first line that names the
 * error. The first frame is that of the caller. In an engine whose errors have no stack, it gives an empty text
 */
export function getStackTrace(): string {
  const { stack } = new Error()
  if (stack == null) {
    return ''
  }
  // V8 writes a line of the error before frames like "    at ...".
  // Firefox and Safari write only the frames.
  // The first frame is getStackTrace itself, so the result starts with its caller
  const frameStart = stack.includes(FRAME_PREFIX_V8)
    ? stack.indexOf('\n') + 1
    : 0
  const frameEnd = stack.indexOf('\n', frameStart)
  return frameEnd < 0 ? '' : stack.substring(frameEnd + 1)
}

const FRAME_PREFIX_V8 = '\n    at '
