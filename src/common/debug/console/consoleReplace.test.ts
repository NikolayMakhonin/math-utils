import { describe, it, expect } from 'vitest'
import { consoleReplace, withConsoleReplace } from './consoleReplace'

describe('consoleReplace', () => {
  it('base', () => {
    const calls: unknown[][] = []
    const restore = consoleReplace((console, level, args) => {
      calls.push([level, ...args])
    })
    try {
      console.log('a', 1)
      console.error('b')
    } finally {
      restore()
    }
    expect(calls).toEqual([
      ['log', 'a', 1],
      ['error', 'b'],
    ])
  })

  it('restore puts back the replaced functions', () => {
    const log = console.log
    const restore = consoleReplace(() => {})
    expect(console.log).not.toBe(log)
    restore()
    expect(console.log).toBe(log)
  })

  it('a nested replacement passes messages to the outer one', () => {
    const calls: unknown[] = []
    const restoreOuter = consoleReplace((console, level, args) => {
      calls.push('outer ' + args[0])
    })
    try {
      const restoreInner = consoleReplace((console, level, args) => {
        calls.push('inner ' + args[0])
        console[level](...args)
      })
      console.log('a')
      restoreInner()
      console.log('b')
    } finally {
      restoreOuter()
    }
    expect(calls).toEqual(['inner a', 'outer a', 'outer b'])
  })
})

describe('withConsoleReplace', () => {
  it('replaces the console until callback returns or throws', () => {
    const { log } = console
    const calls: unknown[][] = []
    const withCalls = withConsoleReplace((console, level, args) => {
      calls.push([level, ...args])
    })

    const result = withCalls(() => {
      console.log('a')
      return 1
    })
    expect(result).toBe(1)
    expect(console.log).toBe(log)

    expect(() =>
      withCalls(() => {
        console.warn('b')
        throw new Error('callback')
      }),
    ).toThrow('callback')
    expect(console.log).toBe(log)

    expect(calls).toEqual([
      ['log', 'a'],
      ['warn', 'b'],
    ])
  })

  it('replaces the console until the promise of callback settles', async () => {
    const { log } = console
    const calls: unknown[][] = []
    const withCalls = withConsoleReplace((console, level, args) => {
      calls.push([level, ...args])
    })

    const result = withCalls(async () => {
      await Promise.resolve()
      console.log('a')
      return 1
    })
    expect(console.log).not.toBe(log)
    await expect(result).resolves.toBe(1)
    expect(console.log).toBe(log)

    await expect(
      withCalls(() => Promise.reject(new Error('callback'))),
    ).rejects.toThrow('callback')
    expect(console.log).toBe(log)

    expect(calls).toEqual([['log', 'a']])
  })

  it('aborts the signal by the first error of handler, and throws it once callback ends', async () => {
    const { log } = console
    let errorsCount = 0
    const withErrors = withConsoleReplace(() => {
      errorsCount++
      throw new Error(`handler ${errorsCount}`)
    })

    const aborted: boolean[] = []
    expect(() => {
      withErrors(abortSignal => {
        aborted.push(abortSignal.aborted)
        console.log('a')
        aborted.push(abortSignal.aborted)
        console.log('b')
      })
    }).toThrow('handler 1')
    expect(aborted).toEqual([false, true])
    expect(console.log).toBe(log)

    await expect(
      withErrors(async () => {
        await Promise.resolve()
        console.log('c')
      }),
    ).rejects.toThrow('handler 3')
    expect(console.log).toBe(log)
  })

  it('reads a thenable as await does, also one whose then returns nothing', async () => {
    const { log } = console
    const result: unknown = withConsoleReplace(() => {})(() => ({
      then(resolve: (value: number) => void) {
        resolve(1)
      },
    }))
    expect(result).toBeInstanceOf(Promise)
    await expect(result).resolves.toBe(1)
    expect(console.log).toBe(log)
  })
})
