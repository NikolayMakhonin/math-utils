import { describe, it, expect } from 'vitest'
import {
  AbortControllerFast,
  type IAbortSignalFast,
} from '@flemist/abort-controller-fast'
import { combineAbortSignals } from './combineAbortSignals'
import { AbortSignalMock } from 'src/common/test/AbortSignalMock'

describe('combineAbortSignals', () => {
  it('base', () => {
    const abortController1 = new AbortControllerFast()
    const abortController2 = new AbortControllerFast()
    const combined = combineAbortSignals(
      abortController1.signal,
      null,
      abortController2.signal,
    )
    expect(combined.aborted).toBe(false)
    expect(combined.reason).toBeUndefined()
    const reasons: unknown[] = []
    combined.subscribe(reason => {
      reasons.push(reason)
    })
    abortController2.abort('reason 2')
    expect(combined.aborted).toBe(true)
    expect(combined.reason).toBe('reason 2')
    abortController1.abort('reason 1')
    expect(combined.reason).toBe('reason 2')
    expect(reasons).toEqual(['reason 2'])

    const combinedIdle = combineAbortSignals(abortController1.signal)
    expect(combinedIdle.aborted).toBe(true)
    expect(combinedIdle.reason).toBe('reason 1')
  })

  it('takes the reason of the first aborted signal in the order of the arguments, and keeps it', () => {
    const abortControllers = [0, 1, 2].map(() => new AbortControllerFast())
    const reasons = [0, 1, 2].map(o => new Error(`reason ${o}`))
    const combined = combineAbortSignals(...abortControllers.map(o => o.signal))
    combined.throwIfAborted()
    abortControllers[2].abort(reasons[2])
    abortControllers[1].abort(reasons[1])
    expect(combined.reason).toBe(reasons[1])
    abortControllers[0].abort(reasons[0])
    expect(combined.reason).toBe(reasons[1])
    expect(() => {
      combined.throwIfAborted()
    }).toThrow(reasons[1])
  })

  it('is aborted as soon as a signal is, before that signal has called all its callbacks', () => {
    const abortController = new AbortControllerFast()
    const events: unknown[] = []
    // The signal calls this callback before the one of the combined signal
    abortController.signal.subscribe(() => {
      events.push(combined.aborted, combined.reason)
      combined.subscribe(reason => {
        events.push(`late callback: ${reason}`)
      })
    })
    const combined = combineAbortSignals(abortController.signal)
    combined.subscribe(reason => {
      events.push(`callback: ${reason}`)
    })
    abortController.abort('reason')
    expect(events).toEqual([
      true,
      'reason',
      'late callback: reason',
      'callback: reason',
    ])
  })

  it('calls each callback once, except one that another callback unsubscribes', () => {
    const abortControllers = [0, 1].map(() => new AbortControllerFast())
    const combined = combineAbortSignals(...abortControllers.map(o => o.signal))
    const events: string[] = []
    combined.subscribe(reason => {
      events.push(`callback 1: ${reason}`)
      unsubscribe2()
    })
    const unsubscribe2 = combined.subscribe(() => {
      events.push('callback 2')
    })
    combined.subscribe(reason => {
      events.push(`callback 3: ${reason}`)
    })
    abortControllers[0].abort('reason 0')
    abortControllers[1].abort('reason 1')
    expect(events).toEqual(['callback 1: reason 0', 'callback 3: reason 0'])
  })

  it('calls a callback with the combined signal as this', () => {
    const abortController = new AbortControllerFast()
    const combined = combineAbortSignals(abortController.signal)
    const signals: IAbortSignalFast[] = []
    function callback(this: IAbortSignalFast) {
      signals.push(this)
    }
    combined.subscribe(callback)
    abortController.abort()
    const unsubscribe = combined.subscribe(callback)
    unsubscribe()
    expect(signals).toHaveLength(2)
    expect(signals[0]).toBe(combined)
    expect(signals[1]).toBe(combined)
  })

  it('combines combined signals, and never aborts without signals', () => {
    const abortController = new AbortControllerFast()
    const never = combineAbortSignals(null, undefined)
    const inner = combineAbortSignals(abortController.signal)
    const outer = combineAbortSignals(never, inner)
    const reasons: unknown[] = []
    for (const abortSignal of [never, outer]) {
      abortSignal.subscribe(reason => {
        reasons.push(reason)
      })
    }
    expect(outer.aborted).toBe(false)
    abortController.abort('reason')
    expect(outer.aborted).toBe(true)
    expect(never.aborted).toBe(false)
    expect(reasons).toEqual(['reason'])
  })

  it('subscribe throws for a callback that is subscribed already, and changes no subscription', () => {
    const abortSignal = new AbortSignalMock()
    const combined = combineAbortSignals(abortSignal)
    function callback() {}
    const unsubscribe = combined.subscribe(callback)
    expect(() => combined.subscribe(callback)).toThrow('Already subscribed')
    unsubscribe()
    expect(abortSignal.subscriptionCount).toBe(0)
  })

  it('subscribes to each signal once, while it has callbacks', () => {
    const abortSignal = new AbortSignalMock()
    const combined = combineAbortSignals(abortSignal, abortSignal)
    expect(abortSignal.subscriptionCount).toBe(0)
    function callback() {}
    const unsubscribe1 = combined.subscribe(callback)
    const unsubscribe2 = combined.subscribe(() => {})
    expect(abortSignal.subscriptionCount).toBe(1)
    unsubscribe1()
    expect(abortSignal.subscriptionCount).toBe(1)
    unsubscribe2()
    expect(abortSignal.subscriptionCount).toBe(0)

    // Subscribes the same callback again. A second call of unsubscribe1 must not end this new subscription
    const unsubscribe3 = combined.subscribe(callback)
    unsubscribe1()
    expect(abortSignal.subscriptionCount).toBe(1)
    unsubscribe3()
    expect(abortSignal.subscriptionCount).toBe(0)

    // An abort of another signal ends the subscription too
    const abortController = new AbortControllerFast()
    combineAbortSignals(abortController.signal, abortSignal).subscribe(callback)
    expect(abortSignal.subscriptionCount).toBe(1)
    abortController.abort()
    expect(abortSignal.subscriptionCount).toBe(0)
  })
})
