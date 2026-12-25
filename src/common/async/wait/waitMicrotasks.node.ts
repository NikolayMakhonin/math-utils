import { afterEach, describe, expect, it, vi } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'
import { waitMicrotasks } from './waitMicrotasks'

describe('waitMicrotasks', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function getPortsCount() {
    return process.getActiveResourcesInfo().filter(o => o === 'MessagePort')
      .length
  }

  it('leaves no message port open, which would keep the process running', async () => {
    const portsCount = getPortsCount()
    await waitMicrotasks()
    expect(getPortsCount()).toBe(portsCount)
  })

  it('on a platform without setImmediate, all waits share one message channel', async () => {
    vi.stubGlobal('setImmediate', undefined)
    await waitMicrotasks()
    const portsCount = getPortsCount()
    await waitMicrotasks()
    expect(getPortsCount()).toBe(portsCount)
  })

  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./waitMicrotasks.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(362)
  })
})
