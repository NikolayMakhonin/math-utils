import { exec } from './exec'

/**
 * Plays a short beep of the system and resolves when it ends.
 * On Linux it runs the program beep, which most distributions do not install,
 * so there it rejects unless beep is installed and works.
 * It rejects on platforms other than macOS, Linux, and Windows
 */
export async function nodeBeep(): Promise<void> {
  const command = BEEP_COMMANDS[process.platform]
  if (command == null) {
    throw new Error(
      `[nodeBeep] Beep not supported on platform: ${process.platform}`,
    )
  }
  await exec(command)
}

const BEEP_COMMANDS: Partial<Record<NodeJS.Platform, string>> = {
  darwin: 'afplay /System/Library/Sounds/Ping.aiff',
  linux: 'beep',
  win32: 'powershell -c [console]::beep(1000,300)',
}
