import { describe, it, expect, vi } from 'vitest'
import { getStackTrace } from './getStackTrace'

describe('getStackTrace', () => {
  it('base', () => {
    function callerOfGetStackTrace() {
      // eslint-disable-next-line sonarjs/prefer-immediate-return -- not a tail call: Safari drops the frame of a function that returns the result of a call
      const stack = getStackTrace()
      return stack
    }
    const stack = callerOfGetStackTrace()
    expect(stack.split('\n')[0]).toContain('callerOfGetStackTrace')
  })

  it('reads the stack format of V8, that of Firefox and Safari, and an error without a stack', () => {
    function test(stackOfError: string | undefined, expected: string) {
      vi.stubGlobal(
        'Error',
        class {
          stack = stackOfError
        },
      )
      try {
        expect(getStackTrace()).toBe(expected)
      } finally {
        vi.unstubAllGlobals()
      }
    }

    test(undefined, '')
    test(
      'Error\n    at getStackTrace (file.js:1:1)\n    at caller (file.js:2:2)',
      '    at caller (file.js:2:2)',
    )
    test('Error\n    at getStackTrace (file.js:1:1)', '')
    test(
      'getStackTrace@file.js:1:1\ncaller@file.js:2:2\n',
      'caller@file.js:2:2\n',
    )
    test('getStackTrace@file.js:1:1\n', '')
  })
})
