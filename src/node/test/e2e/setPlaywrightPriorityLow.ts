import { exec, ExecError } from 'src/node/process/exec'

/**
 * Like Set priority > Low of the Task Manager of Windows, for all processes of the browsers that Playwright has
 * installed into its default folder, so that tests in them slow down the other work on the computer less.
 * In other systems it does nothing.
 * It lowers the processes that run at the moment of the call. A page opened later can run in a new process of the
 * normal priority, so call it again after a new page.
 * When it fails, it prints a warning and resolves
 */
export async function setPlaywrightPriorityLow() {
  if (process.platform !== 'win32') {
    return
  }
  try {
    // SetPriority takes 64 for the low priority, and Win32_Process then shows it as 4
    // docs: https://learn.microsoft.com/windows/win32/cimwin32prov/setpriority-method-in-class-win32-process
    await exec(
      'powershell -NoProfile -Command "Invoke-CimMethod' +
        " -Query 'SELECT * FROM Win32_Process WHERE ExecutablePath LIKE ''%ms-playwright%'' AND Priority != 4'" +
        ' -MethodName SetPriority -Arguments @{ Priority = 64 }"',
    )
  } catch (error) {
    // A browser can end one of its processes while the command runs. The command then reports this process by the
    // code of WMI for "not found", and still lowers the other ones
    if (error instanceof ExecError && error.stderr.includes('0x80041002')) {
      return
    }
    console.warn(
      '[test][setPlaywrightPriorityLow] cannot lower the priority of the browsers',
      error,
    )
  }
}
