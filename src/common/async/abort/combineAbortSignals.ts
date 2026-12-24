import type {
  IAbortSignalFast,
  IUnsubscribe,
} from '@flemist/abort-controller-fast'
import { EMPTY_FUNC } from 'src/common/constants'

type AbortCallback<This> = (
  this: This,
  reason: IAbortSignalFast['reason'],
) => void

/** The class of the signals that combineAbortSignals gives */
export class AbortSignalCombined implements IAbortSignalFast {
  readonly #abortSignals: IAbortSignalFast[] = []
  // The first of #abortSignals that was found aborted, which gives the reason from then on
  #abortedSignal: IAbortSignalFast | null = null
  // Created by the first subscribe, because many combined signals are only checked
  #callbacks: Set<AbortCallback<this>> | null = null
  // The subscriptions to #abortSignals, while there are callbacks
  #unsubscribes: IUnsubscribe[] = []

  constructor(...abortSignals: (IAbortSignalFast | null | undefined)[]) {
    for (let i = 0, len = abortSignals.length; i < len; i++) {
      const abortSignal = abortSignals[i]
      // Each signal once, because it would throw for the second subscription of the same callback
      if (abortSignal != null && !this.#abortSignals.includes(abortSignal)) {
        this.#abortSignals.push(abortSignal)
      }
    }
  }

  get aborted(): boolean {
    return this.#findAbortedSignal() != null
  }

  get reason(): IAbortSignalFast['reason'] {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- IAbortSignalFast declares its reason as any
    return this.#findAbortedSignal()?.reason
  }

  throwIfAborted(): void {
    this.#findAbortedSignal()?.throwIfAborted()
  }

  subscribe(callback: AbortCallback<this>): IUnsubscribe {
    if (this.aborted) {
      callback.call(this, this.reason)
      return EMPTY_FUNC
    }

    this.#callbacks ??= new Set()
    const callbacks = this.#callbacks
    if (callbacks.has(callback)) {
      throw new Error(
        `[AbortSignalCombined][subscribe] Already subscribed: ${String(callback)}`,
      )
    }
    callbacks.add(callback)
    if (callbacks.size === 1) {
      this.#subscribeAll(callbacks)
    }

    // A second call of the unsubscribe does nothing, because it could end a later subscription of the same callback
    let unsubscribed = false
    return () => {
      if (unsubscribed) {
        return
      }
      unsubscribed = true
      callbacks.delete(callback)
      if (callbacks.size === 0) {
        this.#unsubscribeAll()
      }
    }
  }

  #subscribeAll(callbacks: Set<AbortCallback<this>>): void {
    const onAbort = () => {
      this.#unsubscribeAll()
      callbacks.forEach(callback => {
        callback.call(this, this.reason)
      })
      // Frees what the callbacks hold, because an aborted signal can live long
      callbacks.clear()
    }
    const abortSignals = this.#abortSignals
    for (let i = 0, len = abortSignals.length; i < len; i++) {
      this.#unsubscribes.push(abortSignals[i].subscribe(onAbort))
    }
  }

  #unsubscribeAll(): void {
    const unsubscribes = this.#unsubscribes
    this.#unsubscribes = []
    for (let i = 0, len = unsubscribes.length; i < len; i++) {
      unsubscribes[i]()
    }
  }

  #findAbortedSignal(): IAbortSignalFast | null {
    if (this.#abortedSignal == null) {
      const abortSignals = this.#abortSignals
      for (let i = 0, len = abortSignals.length; i < len; i++) {
        if (abortSignals[i].aborted) {
          this.#abortedSignal = abortSignals[i]
          break
        }
      }
    }
    return this.#abortedSignal
  }
}

/**
 * Like AbortSignal.any(), but for IAbortSignalFast, and it leaves out null and undefined. If several signals abort before
 * anybody uses the combined one, its reason is that of the first of them in the order of the arguments. The signals hold
 * no reference to a combined signal without callbacks, so it needs no cleanup
 */
export function combineAbortSignals(
  ...abortSignals: (IAbortSignalFast | null | undefined)[]
): IAbortSignalFast {
  return new AbortSignalCombined(...abortSignals)
}
