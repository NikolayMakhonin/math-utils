import {
  AbortControllerFast,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'
import { runWithFinally } from 'src/common/async/runWithFinally'
import type { EnumOf } from 'src/common/types/common'

// TODO: write doc comments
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

const consoleMethods: ConsoleMethod[] =
  /* @__PURE__ */ Object.values(ConsoleMethod)

// TODO: write doc comments
export type ConsoleMethods = Record<ConsoleMethod, (...args: any[]) => void>

// TODO: write doc comments
export function consoleReplace(
  handler: (console: ConsoleMethods, level: ConsoleMethod, args: any[]) => void,
): () => void {
  const methodsPrev = {} as ConsoleMethods
  const consolePrev = {} as ConsoleMethods
  for (let i = 0, len = consoleMethods.length; i < len; i++) {
    const level = consoleMethods[i]
    const method: ConsoleMethods[ConsoleMethod] = console[level]
    methodsPrev[level] = method
    consolePrev[level] = (...args: any[]) => method.apply(console, args)
    console[level] = (...args: any[]) => {
      handler(consolePrev, level, args)
    }
  }
  return () => {
    for (let i = 0, len = consoleMethods.length; i < len; i++) {
      const level = consoleMethods[i]
      console[level] = methodsPrev[level]
    }
  }
}

// TODO: write doc comments
export type WithConsoleReplaceFunc = <T>(
  callback: (abortSignal: IAbortSignalFast) => T,
) => T

export type WithConsoleReplaceHandler = (
  console: ConsoleMethods,
  level: ConsoleMethod,
  args: any[],
) => void

// TODO: write doc comments
export function withConsoleReplace(
  handler: WithConsoleReplaceHandler,
): WithConsoleReplaceFunc {
  return function _withConsoleReplace<T>(
    callback: (abortSignal: IAbortSignalFast) => T,
  ): T {
    const abortController = new AbortControllerFast()

    const _handler: WithConsoleReplaceHandler = (console, level, args) => {
      try {
        handler(console, level, args)
      } catch (err) {
        if (!abortController.signal.aborted) {
          abortController.abort(err)
        }
      }
    }

    const restore = consoleReplace(_handler)

    const _restore = () => {
      restore()
      abortController.signal.throwIfAborted()
    }

    return runWithFinally(
      null,
      () => callback(abortController.signal),
      _restore,
    ) as T
  }
}
