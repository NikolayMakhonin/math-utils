import { afterEach, describe, expect, it, vi } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'
import { exec } from './exec'
import { nodeBeep } from './nodeBeep'

// The tests replace exec, because a real beep would sound at every run
vi.mock('./exec')

describe('nodeBeep', () => {
  function setPlatform(platform: NodeJS.Platform) {
    vi.stubGlobal(
      'process',
      Object.create(process, { platform: { value: platform } }),
    )
  }

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.mocked(exec).mockReset()
  })

  it('runs one command on macOS, Linux, and Windows', async () => {
    setPlatform('darwin')
    await nodeBeep()
    expect(exec).toHaveBeenCalledTimes(1)
    setPlatform('linux')
    await nodeBeep()
    expect(exec).toHaveBeenCalledTimes(2)
    setPlatform('win32')
    await nodeBeep()
    expect(exec).toHaveBeenCalledTimes(3)
  })

  it('rejects with the error of a failed command', async () => {
    setPlatform('linux')
    const error = new Error('exited with code 127')
    vi.mocked(exec).mockRejectedValue(error)
    await expect(nodeBeep()).rejects.toBe(error)
  })

  it('rejects on another platform and runs nothing', async () => {
    setPlatform('aix')
    await expect(nodeBeep()).rejects.toThrow(
      '[nodeBeep] Beep not supported on platform: aix',
    )
    expect(exec).not.toHaveBeenCalled()
  })

  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./nodeBeep.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(310)
  })
})
