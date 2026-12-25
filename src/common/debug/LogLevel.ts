import type { EnumOf } from 'src/common/types/common'

/**
 * The levels of log messages, as numbers. The more severe a level is, the smaller is its number. When a level is used
 * as a limit, exactly the messages with this level and with smaller numbers are written. The limit `none` writes no
 * message, because no message has a level of 0
 */
export type LogLevel = EnumOf<typeof LogLevel>
export const LogLevel = {
  none: 0,
  error: 1,
  warn: 2,
  debug: 3,
} as const
