import { spawn } from 'child_process'
import * as os from 'os'
import { chromium } from 'playwright'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { exec, ExecError } from 'src/node/process/exec'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'
import { setPlaywrightPriorityLow } from './setPlaywrightPriorityLow'

// With spy, exec works as before, and a test can replace a call of it
vi.mock('src/node/process/exec', { spy: true })

const { PRIORITY_LOW, PRIORITY_NORMAL } = os.constants.priority

describe('setPlaywrightPriorityLow', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    vi.mocked(exec).mockReset()
  })

  it(
    'lowers the priority of all processes of a browser in Windows, and changes nothing in other systems',
    { timeout: 60 * 1000 },
    async () => {
      const browser = await chromium.launch()
      try {
        await browser.newPage()
        const session = await browser.newBrowserCDPSession()
        const { processInfo } = await session.send('SystemInfo.getProcessInfo')
        // If the test runner itself runs with the low priority, the browser has inherited it
        for (const { id } of processInfo) {
          os.setPriority(id, PRIORITY_NORMAL)
        }
        await setPlaywrightPriorityLow()
        const priorityExpected =
          process.platform === 'win32' ? PRIORITY_LOW : PRIORITY_NORMAL
        expect(processInfo.map(({ id }) => os.getPriority(id))).toEqual(
          processInfo.map(() => priorityExpected),
        )
      } finally {
        await browser.close()
      }
    },
  )

  it(
    'keeps the priority of a program that only names the folder of the browsers in its command line',
    { timeout: 60 * 1000 },
    async () => {
      const child = spawn(process.execPath, [
        '-e',
        'setTimeout(() => {}, 60000)',
        'ms-playwright',
      ])
      const id = child.pid!
      try {
        os.setPriority(id, PRIORITY_NORMAL)
        await setPlaywrightPriorityLow()
        expect(os.getPriority(id)).toBe(PRIORITY_NORMAL)
      } finally {
        child.kill()
      }
    },
  )

  it('prints no warning when a process of a browser ends while the command runs', async () => {
    const stderr =
      'Invoke-CimMethod : Not found \n' +
      '    + FullyQualifiedErrorId : HRESULT 0x80041002,Microsoft.Management.Infrastructure.CimCmdlets.InvokeCimMethodCommand\n'
    const error = new ExecError('powershell', 1, null, '', stderr)
    expect(await getWarnings(error)).toEqual([])
  })

  it('prints a warning with the error of a command that failed for another reason', async () => {
    const error = new ExecError('powershell', 1, null, '', 'stderr text')
    expect(await getWarnings(error)).toEqual([[expect.any(String), error]])
  })

  it('prints a warning with the error of a command that did not start', async () => {
    const error = new Error('spawn EMFILE')
    expect(await getWarnings(error)).toEqual([[expect.any(String), error]])
  })

  it('runs no command in Linux', async () => {
    setPlatform('linux')
    await setPlaywrightPriorityLow()
    expect(exec).not.toHaveBeenCalled()
  })

  it('size', async () => {
    expect(
      await calcMinifiedSize([
        new URL('./setPlaywrightPriorityLow.ts', import.meta.url),
      ]),
    ).toBeLessThanOrEqual(508)
  })

  async function getWarnings(error: Error) {
    setPlatform('win32')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.mocked(exec).mockRejectedValueOnce(error)
    await setPlaywrightPriorityLow()
    return warn.mock.calls
  }

  function setPlatform(platform: NodeJS.Platform) {
    vi.stubGlobal(
      'process',
      Object.create(process, { platform: { value: platform } }),
    )
  }
})
