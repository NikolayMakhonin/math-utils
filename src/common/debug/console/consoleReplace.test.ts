import { describe, it, expect } from 'vitest'
import { consoleReplace, withConsoleReplace } from './consoleReplace'

describe('consoleReplace', () => {
  it('base', () => {
    const { log } = console
    const calls: unknown[][] = []
    const restore = consoleReplace((_console, level, args: unknown[]) => {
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
    expect(console.log).toBe(log)
  })

  it('restore puts the console back as it was', () => {
    const consoleBefore = { ...console }
    const restore = consoleReplace(() => {})
    expect({ ...console }).not.toStrictEqual(consoleBefore)
    restore()
    expect({ ...console }).toStrictEqual(consoleBefore)
  })

  it('a nested replacement passes messages to the outer one', () => {
    const calls: string[] = []
    const restoreOuter = consoleReplace((_console, _level, args: string[]) => {
      calls.push(`outer ${args[0]}`)
    })
    try {
      const restoreInner = consoleReplace((console, level, args: string[]) => {
        calls.push(`inner ${args[0]}`)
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

  it('replacements that overlap can end in any order', () => {
    const { log } = console
    const calls: string[] = []
    function replace(name: string) {
      return consoleReplace((console, level, args: string[]) => {
        calls.push(`${name} ${args[0]}`)
        console[level](...args)
      })
    }

    // Stands in place of the original console, so that the test prints nothing
    const restoreBase = consoleReplace((_console, _level, args: string[]) => {
      calls.push(`base ${args[0]}`)
    })
    try {
      const restoreFirst = replace('first')
      const restoreSecond = replace('second')
      const restoreThird = replace('third')
      console.log('a')
      restoreSecond()
      // A second call of the same function changes nothing
      restoreSecond()
      console.log('b')
      restoreFirst()
      console.log('c')
      restoreThird()
      console.log('d')
    } finally {
      restoreBase()
    }
    expect(calls).toEqual([
      'third a',
      'second a',
      'first a',
      'base a',
      'third b',
      'first b',
      'base b',
      'third c',
      'base c',
      'base d',
    ])
    expect(console.log).toBe(log)
  })
})

describe('withConsoleReplace', () => {
  it('replaces the console until callback returns or throws', () => {
    const { log } = console
    const calls: unknown[][] = []
    const withCalls = withConsoleReplace((_console, level, args: unknown[]) => {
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
    const withCalls = withConsoleReplace((_console, level, args: unknown[]) => {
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

  it('aborts the signal at the first error of handler, and throws this error once callback ends', async () => {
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

  it('reads a thenable as await does, also if its then method returns nothing', async () => {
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
