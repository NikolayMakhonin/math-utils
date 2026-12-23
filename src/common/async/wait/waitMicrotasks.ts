import type { IAbortSignalFast } from '@flemist/abort-controller-fast'
import { promiseToAbortable } from 'src/common/async/abort/promiseToAbortable'
import { isPromiseLike } from 'src/common/async/promise/isPromiseLike'

/**
 * Resolves in a later macrotask, when no microtasks are left in the queue.
 * With an abort signal, it rejects with the reason of the abort if the signal aborts first.
 * With a promise, it settles as the promise does if the promise settles first
 */
export function waitMicrotasks(
  abortSignalOrPromise?: null | IAbortSignalFast | PromiseLike<unknown>,
): Promise<void> {
  const wait = new Promise<void>(runAfterMicrotasks)
  if (isPromiseLike(abortSignalOrPromise)) {
    // The type hides the value of the promise, because a caller could not tell whether the promise or the wait gave it
    return Promise.race([wait, abortSignalOrPromise]) as Promise<void>
  }
  return promiseToAbortable(abortSignalOrPromise, wait)
}

let messageChannel: MessageChannel | null = null
const messageCallbacks: (() => void)[] = []

/** Calls the callback when no microtasks are left in the queue */
function runAfterMicrotasks(callback: () => void): void {
  // Node.js has setImmediate. A message channel would do there too, but its open port would keep the process running
  if (typeof setImmediate === 'function') {
    setImmediate(callback)
    return
  }
  // Browsers have no setImmediate and delay a nested setTimeout by at least 4 ms, while a message has no such delay.
  // The setimmediate polyfill sends messages too, but it sets a global, so its import would stay in the bundle of every
  // app that uses this library
  if (messageChannel == null) {
    messageChannel = new MessageChannel()
    messageChannel.port1.onmessage = () => {
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- Each message follows the push of its callback
      messageCallbacks.shift()!()
    }
  }
  // Every callback gets a message of its own, so that the microtasks that it adds run before the next callback
  messageCallbacks.push(callback)
  messageChannel.port2.postMessage(null)
}
