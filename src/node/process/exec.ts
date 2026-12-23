import { spawn, type SpawnOptions } from 'child_process'

/**
 * Like the promise form of exec of child_process, but resolves with the stdout alone, decoded as UTF-8, and takes
 * the options of spawn, with shell on by default. The output has no size limit, unlike maxBuffer of exec.
 * The command gets an empty stdin, unless the option stdio sets another one.
 * For an exit code other than 0, or an end by a signal, it rejects with an error whose message holds the command,
 * the code or the signal, the stdout, and the stderr.
 * A kill by the options timeout and signal ends the shell alone, so a program that it has started can run on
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
      const end = code == null ? `signal ${signal}` : `code ${code}`
      reject(
        new Error(
          `[exec] command (${command}) exited with ${end}\nstdout:\n${stdout}\n\nstderr:\n${stderr}\n`,
        ),
      )
    })
  })
}
