import { type GetDateInetOptions, getDateInet } from './getDateInet'
import { DATE_JUMP_MINIMUM } from './clock-date'
import { clockReal } from './clock'
import type { NumberRange } from 'src/common/types'

// A second, because a server writes only whole seconds into the Date header and leaves out the rest
const DATE_HEADER_LAG_MAXIMUM = 1000

export type GetDateInetRangeOptions = GetDateInetOptions & {
  /**
   * With true, the function does not throw when Date.now() jumps forward by more than DATE_JUMP_MINIMUM during the
   * request. Instead, the range gets wider by this jump, so it still contains real time. Every other error is thrown as
   * without this option
   */
  dontThrow?: null | boolean
}

/**
 * Asks a web server for the time, and returns the range that contains real time at the moment of the return. Both ends
 * are dates in whole milliseconds, like Date.now().
 * The range comes from the Date header of the response. Its width is 1 second plus the duration of the request, because
 * the header holds only whole seconds, and the server can write it at any moment of the request.
 * Throws if the request fails, if the response has no valid Date header, if the timeout passes (a TimeoutError), or if
 * `abortSignal` aborts (the reason of the abort).
 * Throws also if Date.now() jumps forward by more than DATE_JUMP_MINIMUM during the request. The device may have slept
 * then, so the duration of the request is not certain
 */
export async function getDateInetRange(
  options?: null | GetDateInetRangeOptions,
): Promise<NumberRange> {
  const clock = options?.clock ?? clockReal
  const timeStart = clock.time.value()
  const dateStart = Date.now()
  const dateInet = await getDateInet(options)
  let duration = clock.time.value() - timeStart
  const dateJump = Date.now() - dateStart - duration
  if (dateJump > DATE_JUMP_MINIMUM) {
    if (!options?.dontThrow) {
      throw new Error(
        `[getDateInetRange] Date.now() got ahead of clock.time.value() by ${dateJump} ms during the request, so clock.time.value() may have missed a sleep`,
      )
    }
    // During a sleep of the device, clock.time.value() can stand still, while Date.now() counts the sleep too
    duration += dateJump
  }
  // The server has written the header at an unknown moment of the request, so at most the whole duration has passed
  // since that moment
  return [dateInet, dateInet + DATE_HEADER_LAG_MAXIMUM + Math.ceil(duration)]
}
