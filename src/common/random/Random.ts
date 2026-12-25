// noinspection PointlessBitwiseExpressionJS
// The operators | 0 and >>> 0 convert numbers to 32-bit integers here, which the inspection takes for no-ops

/* eslint-disable @typescript-eslint/no-magic-numbers -- The numbers below are those of the algorithm mulberry32, and 2 ** 32, the count of 32-bit integers */

/** A random seed, an integer from 0 to 2^32 - 1 */
export function getRandomSeed(): number {
  return (Math.random() * 2 ** 32) >>> 0
}

/**
 * Returns a function like Math.random, but a seed makes its numbers reproducible: the same seed always gives the same
 * numbers in the same order. The seed must be an integer.
 * Without a seed, the function gives the numbers of Math.random
 */
export function getRandomFunc(seed?: null | number): () => number {
  if (seed == null) {
    // A function that calls the method next of a new Random would also give the numbers of Math.random. But its calls
    // took up to 20% longer, and its creation together with its first call up to 99% longer
    return randomWithoutSeed
  }
  const rnd = new Random(seed)
  return () => rnd.next()
}

// It reads Math.random at every call. So if code replaces Math.random later, as a test does by a mock, this function
// calls the replacement
function randomWithoutSeed(): number {
  return Math.random()
}

/**
 * Like Math.random, but a seed makes its numbers reproducible: the same seed always gives the same numbers in the same
 * order. The seed must be an integer.
 * Without a seed, it gives the numbers of Math.random
 */
export class Random {
  readonly #seed: number | null | undefined
  #state: number

  constructor(seed?: null | number) {
    if (seed != null && !Number.isInteger(seed)) {
      throw new Error(`[random][Random] seed (${seed}) must be an integer`)
    }
    this.#seed = seed
    // Without a seed, the method next does not use the state. The state is 0 then and not null, because with null here,
    // the calls of next took 9 to 14% longer for the generators that have a seed
    this.#state = seed ?? 0
  }

  get seed(): number | null | undefined {
    return this.#seed
  }

  /** Like the method next, but gives a seed, an integer from 0 to 2^32 - 1 */
  nextSeed(): number {
    return (this.next() * 2 ** 32) >>> 0
  }

  /**
   * Gives a new Random with the seed that nextSeed gives. After that, this Random and the new one are independent: the
   * numbers that code takes from one of them never change the numbers of the other
   */
  nextRandom(): Random {
    return new Random(this.nextSeed())
  }

  /** Gives the next random number, which is at least 0 and below 1, like that of Math.random */
  next(): number {
    if (this.#seed == null) {
      return Math.random()
    }
    // The algorithm mulberry32
    // from: https://stackoverflow.com/a/47593316/5221762
    const state = (this.#state + 0x6d2b79f5) | 0
    this.#state = state
    let value = Math.imul(state ^ (state >>> 15), state | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    // A signed 32-bit integer divided by 2 ** 32 lies from -0.5 to 0.5 (exclusive)
    return (value ^ (value >>> 14)) / 2 ** 32 + 0.5
  }

  /** An independent copy that goes on from the same place: with a seed, both give the same numbers from now on */
  clone(): Random {
    const clone = new Random(this.#seed)
    clone.#state = this.#state
    return clone
  }
}
