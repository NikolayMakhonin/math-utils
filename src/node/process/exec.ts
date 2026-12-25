import { spawn, type SpawnOptions } from 'child_process'

/**
 * Like the promise form of exec of child_process, but resolves with the stdout alone, decoded as UTF-8, and takes
 * the options of spawn, with shell on by default. It has no maxBuffer, so the size of the output is not limited.
 * The command gets an empty stdin, unless the option stdio sets another one.
 * For an exit code other than 0, or an end by a signal of the system, such as SIGTERM, it rejects with an ExecError.
 * It waits until nothing can write to the output any more. So if the command leaves a program running in the
 * background, it waits for the end of this program too. In Linux, it does not wait if the command redirects the output
 * of the program. In Windows, it waits even then.
 * After the time of the option timeout, or when the option signal aborts, it kills the shell and rejects at once, with
 * an ExecError after the timeout and with an AbortError after the abort. A program that the shell has started can run
 * on
 */
export function exec(command: string, options?: null | SpawnOptions) {
  return new Promise<string>((resolve, reject) => {
    const child = spawn(command, {
      ...options,
      shell: options?.shell ?? true,
      // By default, spawn makes stdin a pipe, which no caller of exec can write to or close.
      // A command that reads its stdin would wait for the end of that pipe forever
      stdio: options?.stdio ?? ['ignore', 'pipe', 'pipe'],
    })

    let stdout = ''
    let stderr = ''
    // A stream is missing when no file descriptor is free for it, and when stdio sends its output elsewhere
    child.stdout?.setEncoding('utf8').on('data', (text: string) => {
      stdout += text
    })
    // A child whose pipe nobody reads blocks once the pipe is full
    child.stderr?.setEncoding('utf8').on('data', (text: string) => {
      stderr += text
    })

    child.on('error', reject)

    // The options timeout and signal kill the shell alone. A program that it has started runs on and holds the
    // streams open. Until it ends, 'close' would not come, and the open streams would keep this process running.
    // In every other case the streams stay open, because they can still hold the last output of the child
    child.on('exit', () => {
      if (child.killed && child.signalCode != null) {
        child.stdout?.destroy()
        child.stderr?.destroy()
      }
    })

    // 'close' comes after the output streams of the child have ended,
    // while 'exit' can come before their last data
    child.on('close', (code, signal) => {
      if (code === 0) {
        resolve(stdout)
        return
      }
      reject(new ExecError(command, code, signal, stdout, stderr))
    })
  })
}

/**
 * The error of exec for a command that ended with an exit code other than 0 or by a signal.
 * Its message holds the command, the code or the signal, the stdout, and the stderr
 */
export class ExecError extends Error {
  /** The exit code, or null when a signal ended the command */
  readonly code: number | null
  /** The signal that ended the command, or null when it ended with an exit code */
  readonly signal: NodeJS.Signals | null
  readonly stdout: string
  readonly stderr: string

  constructor(
    command: string,
    code: number | null,
    signal: NodeJS.Signals | null,
    stdout: string,
    stderr: string,
  ) {
    const exitStatus = code == null ? `signal ${signal}` : `code ${code}`
    super(
      `[exec] command (${command}) exited with ${exitStatus}\nstdout:\n${stdout}\n\nstderr:\n${stderr}\n`,
    )
    this.name = 'ExecError'
    this.code = code
    this.signal = signal
    this.stdout = stdout
    this.stderr = stderr
  }
}
