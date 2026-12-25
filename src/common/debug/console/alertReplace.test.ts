import { afterEach, describe, expect, it, vi } from 'vitest'
import { alertReplace } from './alertReplace'

describe('alertReplace', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  // Puts a stub in place of alert, because the alert of a browser waits for a person, and Node.js has none.
  // Node.js has no window either. In a page, window and globalThis are the same object, so globalThis takes its place
  function stubAlert() {
    const alertStub = vi.fn()
    vi.stubGlobal('alert', alertStub)
    if (typeof window === 'undefined') {
      vi.stubGlobal('window', globalThis)
    }
    return alertStub
  }

  it('base', () => {
    const alertStub = stubAlert()
    const messages: unknown[] = []
    const restore = alertReplace((_alert, message) => {
      messages.push(message)
    })
    /* eslint-disable no-alert -- the calls go to the replacement that the test checks, never to a dialog */
    window.alert('message')
    window.alert()
    /* eslint-enable no-alert */
    expect(messages).toEqual(['message', undefined])
    expect(alertStub).not.toHaveBeenCalled()
    restore()
    expect(alert).toBe(alertStub)
  })

  it('replacements that overlap can end in any order', () => {
    const alertStub = stubAlert()
    const calls: string[] = []
    function replace(name: string) {
      return alertReplace((alert, message: string) => {
        calls.push(`${name} ${message}`)
        alert(message)
      })
    }

    const restoreFirst = replace('first')
    const restoreSecond = replace('second')
    /* eslint-disable no-alert -- the calls go to the replacements that the test checks, never to a dialog */
    window.alert('a')
    restoreFirst()
    window.alert('b')
    /* eslint-enable no-alert */
    restoreSecond()
    expect(calls).toEqual(['second a', 'first a', 'second b'])
    expect(alertStub.mock.calls).toEqual([['a'], ['b']])
    expect(alert).toBe(alertStub)
  })
})
