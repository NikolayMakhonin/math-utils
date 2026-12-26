import { describe, it, expect } from 'vitest'
import { AbortControllerFast } from '@flemist/abort-controller-fast'
import { TimeoutError } from 'src/common/async/timeout/TimeoutError'
import { ClockMock } from './clock'
import { getDateInet } from './getDateInet'

const MODULE_URL = new URL('./getDateInet.ts', import.meta.url).href

// The worker is created from a blob: url to test the default url in the hardest case.
// A blob worker has no window, and '/' cannot be resolved against its blob: url
const WORKER_CODE = `
const { getDateInet } = await import(${JSON.stringify(MODULE_URL)})
self.postMessage(await getDateInet())
`

function getDateInetInWorker(): Promise<number> {
  const worker = new Worker(
    URL.createObjectURL(new Blob([WORKER_CODE], { type: 'text/javascript' })),
    { type: 'module' },
  )
  return new Promise<number>((resolve, reject) => {
    worker.onmessage = (event: MessageEvent<number>) => {
      resolve(event.data)
    }
    worker.onerror = event => {
      reject(new Error(`[test][getDateInet] worker error: ${event.message}`))
    }
  }).finally(() => {
    worker.terminate()
  })
}

describe('getDateInet', () => {
  // The test server runs on the same machine, so its date is close to the device clock
  function test(date: number) {
    expect(Math.abs(date - Date.now())).toBeLessThan(60 * 1000)
  }

  it('default url in a page', async () => {
    test(await getDateInet())
    // The call ends the loading of the body and reads the header after that
    test(await getDateInet({ method: 'GET' }))
  })

  it('default url in a web worker', async () => {
    test(await getDateInetInWorker())
  })

  // The fetch of WebKit rejects with an error of its own, whatever the reason of the abort is
  it('rejects with a TimeoutError after a timeout, and with the reason of an abort', async () => {
    const clock = new ClockMock()
    const timedOut = getDateInet({ timeout: 1, clock })
    clock.time.addValue(1)
    await expect(timedOut).rejects.toThrow(TimeoutError)

    const abortController = new AbortControllerFast()
    const aborted = getDateInet({ abortSignal: abortController.signal })
    abortController.abort('reason')
    await expect(aborted).rejects.toBe('reason')
  })
})
