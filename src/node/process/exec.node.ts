import { spawn, type ChildProcess } from 'child_process'
import { EventEmitter } from 'events'
import { Readable } from 'stream'
import { describe, it, expect, vi } from 'vitest'
import { calcMinifiedSize } from 'src/node/test/size/calcMinifiedSize'
import { exec, ExecError } from './exec'

// With spy, the functions of the module work as before, and a test can replace a call of one of them
vi.mock('child_process', { spy: true })

describe('exec', () => {
  it(
    'finishes also when the command writes much to stderr',
    { timeout: 20 * 1000 },
    async () => {
      const size = 10 * 1024 * 1024
      const output = await exec(
        `node -e "process.stderr.write('x'.repeat(${size})); process.stdout.write('done')"`,
      )
      expect(output).toBe('done')
    },
  )

  it('finishes also when the command reads its stdin to the end', async () => {
    const output = await exec(
      `node -e "process.stdin.resume().on('end', () => process.stdout.write('end of stdin'))"`,
    )
    expect(output).toBe('end of stdin')
  })

  it('runs the command in the shell also when the option shell is undefined', async () => {
    const output = await exec(`node -e "process.stdout.write('text')"`, {
      shell: undefined,
    })
    expect(output).toBe('text')
  })

  it('starts the program without a shell when the option shell is false', async () => {
    await expect(
      exec('not-existing-program', { shell: false }),
    ).rejects.toThrow('spawn not-existing-program ENOENT')
  })

  it('resolves with an empty text when the option stdio ignores the output', async () => {
    const output = await exec(`node -e "process.stdout.write('text')"`, {
      stdio: 'ignore',
    })
    expect(output).toBe('')
  })

  it('rejects with an ExecError that holds the command, the exit code, the stdout, and the stderr of a failed command', async () => {
    const command = `node -e "process.stdout.write('stdout text'); process.stderr.write('stderr text'); process.exit(3)"`
    const promise = exec(command)
    await expect(promise).rejects.toBeInstanceOf(ExecError)
    await expect(promise).rejects.toMatchObject({
      name: 'ExecError',
      message: `[exec] command (${command}) exited with code 3\nstdout:\nstdout text\n\nstderr:\nstderr text\n`,
      code: 3,
      signal: null,
      stdout: 'stdout text',
      stderr: 'stderr text',
    })
  })

  it('decodes a character whose bytes come in two chunks', async () => {
    const command = `node -e "for (const stream of [process.stdout, process.stderr]) { stream.write(Buffer.from([0xd0])); setTimeout(() => stream.write(Buffer.from([0xb6])), 100) } process.exitCode = 1"`
    await expect(exec(command)).rejects.toThrow('\nstdout:\nж\n\nstderr:\nж\n')
  })

  it('rejects after the timeout without waiting for the program that the shell has started', async () => {
    const command = `node -e "setTimeout(() => process.stdout.write('end'), 3000)"`
    await expect(exec(command, { timeout: 500 })).rejects.toMatchObject({
      message: `[exec] command (${command}) exited with signal SIGTERM\nstdout:\n\n\nstderr:\n\n`,
      code: null,
      signal: 'SIGTERM',
    })
  })

  it('rejects after the timeout also when the option stdio ignores the output', async () => {
    await expect(
      exec(`node -e "setTimeout(() => {}, 1000)"`, {
        stdio: 'ignore',
        timeout: 100,
      }),
    ).rejects.toThrow('exited with signal SIGTERM')
  })

  it('keeps the output that comes after the exit of a child that crashed, or that ended with an exit code of its own although exec killed it', async () => {
    async function test(
      killed: boolean,
      exitCode: number | null,
      signalCode: NodeJS.Signals | null,
    ) {
      class ChildProcessMock extends EventEmitter {
        readonly stdout = Readable.from(['last stdout'])
        readonly stderr = Readable.from(['last stderr'])
        readonly killed = killed
        readonly signalCode = signalCode
      }
      const child = new ChildProcessMock()
      vi.mocked(spawn).mockReturnValueOnce(child as ChildProcess)
      const promise = exec('node')
      child.emit('exit', exitCode, signalCode)
      // The streams give their text asynchronously, so it comes after the exit
      await new Promise(resolve => {
        setTimeout(resolve)
      })
      child.emit('close', exitCode, signalCode)
      await expect(promise).rejects.toThrow(
        '\nstdout:\nlast stdout\n\nstderr:\nlast stderr\n',
      )
    }

    await test(false, null, 'SIGSEGV')
    await test(true, 1, null)
  })

  it('rejects with the reason when the system has no free file descriptor for the command', async () => {
    // In this case, spawn returns a process without streams, which emits the reason as its error
    const child = new EventEmitter()
    vi.mocked(spawn).mockReturnValueOnce(child as ChildProcess)
    const promise = exec('node')
    const error = new Error('spawn EMFILE')
    child.emit('error', error)
    await expect(promise).rejects.toBe(error)
  })

  it('size', async () => {
    expect(
      await calcMinifiedSize([new URL('./exec.ts', import.meta.url)]),
    ).toBeLessThanOrEqual(741)
  })
})
