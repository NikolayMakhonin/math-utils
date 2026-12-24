import { PairingHeap, type PairingNode } from '@flemist/pairing-heap'
import { type IClockTime, TIMEOUT_MAXIMUM } from './contracts'

type ClockTimeMockTimer = {
  readonly id: number
  readonly time: number
  readonly handler: () => void
}

type ClockTimeMockHandle = PairingNode<ClockTimeMockTimer>

function timerLessThan(a: ClockTimeMockTimer, b: ClockTimeMockTimer): boolean {
  return a.time < b.time || (a.time === b.time && a.id < b.id)
}

/**
 * A clock for tests. Its time stands still until setValue() or addValue() moves it, and these calls run the timers that
 * are due by the new time
 */
export class ClockTimeMock implements IClockTime<ClockTimeMockHandle> {
  readonly #queue = new PairingHeap<ClockTimeMockTimer>({
    lessThanFunc: timerLessThan,
  })
  #time = 1
  #timeUnique = 0
  // The id of the last timer. Timers that are due at the same time run in the order of their ids
  #lastId = 0

  /** The count of the timers that have neither run nor been cleared */
  get queueSize(): number {
    return this.#queue.size
  }

  /** The value() at which the next timer is due, or null without timers */
  get timeNextQueued(): number | null {
    return this.#queue.getMin()?.time ?? null
  }

  /** Moves value() forward by duration, as setValue() does */
  addValue(duration: number): void {
    this.setValue(this.#time + duration)
  }

  /**
   * Moves value() to time and runs the timers that are due by then, in the order of their times. Each of them runs while
   * value() is the time at which it is due. Throws for a time below value() and for one that is not finite
   */
  setValue(time: number): void {
    if (!Number.isFinite(time) || time < this.#time) {
      throw new Error(
        `[ClockTimeMock][setValue] time (${time}) should be a finite number >= value() (${this.#time})`,
      )
    }

    let timer = this.#queue.getMin()
    while (timer != null && timer.time <= time) {
      this.#queue.deleteMin()
      this.#time = timer.time
      timer.handler()
      timer = this.#queue.getMin()
    }

    // A handler can have moved the time further
    this.#time = Math.max(this.#time, time)
  }

  value(): number {
    return this.#time
  }

  valueUnique(): number {
    const next = Math.max(this.#timeUnique, this.value()) + 1
    this.#timeUnique = next
    return next
  }

  setTimeout(handler: () => void, timeout: number): ClockTimeMockHandle {
    // The negated comparison also rejects NaN
    if (!(timeout <= TIMEOUT_MAXIMUM)) {
      throw new RangeError(
        `[ClockTimeMock][setTimeout] timeout (${timeout}) should be <= ${TIMEOUT_MAXIMUM}`,
      )
    }
    this.#lastId++
    return this.#queue.add({
      id: this.#lastId,
      // As in setTimeout() of browsers and Node.js, a timeout below 0 counts as 0. A timer due before value() would make
      // setValue() move value() back while its handler runs
      time: this.#time + Math.max(timeout, 0),
      handler,
    })
  }

  clearTimeout(handle: ClockTimeMockHandle | null | undefined): void {
    if (handle != null) {
      this.#queue.delete(handle)
    }
  }
}
