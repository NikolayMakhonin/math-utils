import {
  AbortControllerFast,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'
import { runWithFinally } from 'src/common/async/runWithFinally'
import type { EnumOf } from 'src/common/types/common'
import { methodsReplace } from './methodsReplace'

// docs: https://console.spec.whatwg.org/
/** The name of a method of the console. The list holds every method of the Console Standard */
export type ConsoleMethod = EnumOf<typeof ConsoleMethod>
export const ConsoleMethod = {
  log: 'log',
  warn: 'warn',
  error: 'error',
  info: 'info',
  debug: 'debug',
  trace: 'trace',
  assert: 'assert',
  dir: 'dir',
  dirxml: 'dirxml',
  table: 'table',
  group: 'group',
  groupCollapsed: 'groupCollapsed',
  groupEnd: 'groupEnd',
  time: 'time',
  timeEnd: 'timeEnd',
  timeLog: 'timeLog',
  count: 'count',
  countReset: 'countReset',
  clear: 'clear',
} as const

const CONSOLE_METHODS: ConsoleMethod[] =
  /* @__PURE__ */ Object.values(ConsoleMethod)

/* eslint-disable @typescript-eslint/no-explicit-any -- With unknown, the global console would not fit ConsoleMethods,
   because its assert takes a boolean, and a handler could not read a property of an argument */

/** An object with every method of the console, such as the global console */
export type ConsoleMethods = Record<ConsoleMethod, (...args: any[]) => void>

/**
 * Gets every call of a replaced console, the name of the method as level and its arguments as args.
 * The object console holds the methods from before the replacement, by which the handler can print. A call of the global
 * console inside the handler would call the handler again
 */
export type WithConsoleReplaceHandler = (
  console: ConsoleMethods,
  level: ConsoleMethod,
  args: any[],
) => void
/* eslint-enable @typescript-eslint/no-explicit-any */

/**
 * Replaces every method of the global console by a call of handler. Returns a function that ends the replacement.
 * Replacements can overlap and end in any order. The last one gets the calls, and the console that its handler gets
 * passes them to the one before it. After the end of all of them the console has its original methods again
 */
export function consoleReplace(handler: WithConsoleReplaceHandler): () => void {
  return methodsReplace(console, CONSOLE_METHODS, replacements, handler)
}

const replacements: ConsoleMethods[] = []

/** Runs callback while the console is replaced, and returns its result. The signal tells callback to stop */
export type WithConsoleReplaceFunc = <T>(
  callback: (abortSignal: IAbortSignalFast) => T,
) => T

/**
 * Like consoleReplace, but the returned function replaces the console only while it runs callback. When callback
 * returns a promise, the replacement ends once the promise settles.
 * The first error that handler throws aborts the signal of the run. The run fails with this error once callback ends,
 * whatever callback returns or throws
 */
export function withConsoleReplace(
  handler: WithConsoleReplaceHandler,
): WithConsoleReplaceFunc {
  return function callWithConsoleReplace<T>(
    callback: (abortSignal: IAbortSignalFast) => T,
  ): T {
    const abortController = new AbortControllerFast()
    const restore = consoleReplace((console, level, args) => {
      try {
        handler(console, level, args)
      } catch (err) {
        // Only the first call changes the signal
        abortController.abort(err)
      }
    })
    return runWithFinally(
      null,
      () => callback(abortController.signal),
      () => {
        restore()
        abortController.signal.throwIfAborted()
      },
    ) as T
  }
}
