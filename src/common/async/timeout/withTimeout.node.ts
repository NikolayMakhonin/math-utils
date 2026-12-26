import { describe, expect, it } from 'vitest'
import { EMPTY_FUNC } from 'src/common/constants'
import { ClockMock } from 'src/common/time/clock'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'
import { timeoutAbortController } from './timeoutAbortController'
import type { TimeoutError } from './TimeoutError'
import { withTimeout } from './withTimeout'

describe('withTimeout', () => {
  // Only the engine V8, which Node.js has, puts the waiting async functions into a stack
  it('the stack of a TimeoutError shows the async functions that wait for the call that has timed out', async () => {
    const clock = new ClockMock()
    async function loadUser() {
      await withTimeout(() => new Promise(() => {}), { timeout: 1, clock })
    }
    async function showPage() {
      await loadUser()
    }
    async function test(promise: Promise<unknown>, names: string[]) {
      clock.time.addValue(1)
      const error = await promise.catch((o: unknown) => o)
      const lines = (error as TimeoutError).stack
        ?.split('\n')
        .filter(line => !line.includes('node:internal'))
      names.forEach((name, i) => {
        // The first line of a stack is the message
        expect(lines?.[i + 1]).toContain(` ${name} (`)
      })
    }
    await test(showPage(), ['withTimeout', 'loadUser', 'showPage'])
    // The timeout of the outer call has not passed, so this call leaves the stack of the inner one as it is
    await test(withTimeout(loadUser, { timeout: 2, clock }), [
      'withTimeout',
      'loadUser',
    ])
  })

  it('a call whose signal another timeout has aborted leaves the stack of that TimeoutError as it is', async () => {
    const clock = new ClockMock()
    const abortSignal = timeoutAbortController({ timeout: 1, clock })?.signal
    clock.time.addValue(1)
    const error = abortSignal?.reason as TimeoutError
    const { stack } = error
    await expect(
      withTimeout(EMPTY_FUNC, { abortSignal, timeout: 1, clock }),
    ).rejects.toBe(error)
    expect(error.stack).toBe(stack)
  })

  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./TimeoutError.ts', import.meta.url),
        new URL('./timeoutAbortController.ts', import.meta.url),
        new URL('./withTimeout.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(1064)
  })
})
