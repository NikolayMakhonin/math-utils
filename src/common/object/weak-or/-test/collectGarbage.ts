import * as v8 from 'v8'
import * as vm from 'vm'

let contextGc: GCFunction | null = null

/**
 * Runs the garbage collector of Node.js, also if node was started without the flag --expose-gc. It runs it in a later
 * task, because a WeakRef keeps its object alive until the end of the task that created the WeakRef or read it
 */
export async function collectGarbage(): Promise<void> {
  await new Promise<void>(resolve => {
    setTimeout(resolve, 0)
  })
  if (contextGc == null) {
    // The flag gives the function gc only to a context of the module vm that is created after it, so gc comes from a
    // new context. The cast is needed, because runInNewContext returns any
    v8.setFlagsFromString('--expose-gc')
    contextGc = vm.runInNewContext('gc') as GCFunction
  }
  contextGc()
}
