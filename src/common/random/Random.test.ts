import { afterEach, describe, expect, it, vi } from 'vitest'
import { getRandomFunc, getRandomSeed, Random } from './Random'

describe('Random', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  // The expected numbers are the first ones of the seed, multiplied by 2^32, which makes them integers.
  // They come from another implementation of mulberry32, written with BigInt.
  // A seed should give the same numbers in every version of the library, because saved seeds reproduce earlier runs
  function testSeed(seed: number, expected: number[]) {
    const rnd = new Random(seed)
    const random = getRandomFunc(seed)
    for (const value of expected) {
      expect(rnd.next() * 2 ** 32).toBe(value)
      expect(random() * 2 ** 32).toBe(value)
    }
  }

  it('numbers of a seed', () => {
    testSeed(0, [3291788386, 2148899895, 3106429704])
    testSeed(1, [545778419, 2159233481, 117884139])
    testSeed(-1, [1702622163, 2961286564, 926221200])
    testSeed(2 ** 31 - 1, [3990445905, 2693525388, 3802237903])
    testSeed(2 ** 31, [1376870140, 4072096955, 1218101196])
    testSeed(2 ** 32 - 1, [1702622163, 2961286564, 926221200])
    // From about 2^53 up, the first sum of the seed and 0x6d2b79f5 rounds
    testSeed(2 ** 53 - 2, [1702622163, 2961286564, 926221200])
    testSeed(1e20, [2593324285, 4130824599, 2262800822])
  })

  it('numbers of Math.random without a seed', () => {
    const rnd = new Random()
    const rndNull = new Random(null)
    const random = getRandomFunc()
    const randomNull = getRandomFunc(null)
    // All four should also follow a replacement of Math.random made after their creation
    const mathRandom = vi.spyOn(Math, 'random')
    for (const value of [0, 0.5, 1 - 2 ** -53]) {
      mathRandom.mockReturnValue(value)
      expect(rnd.next()).toBe(value)
      expect(rndNull.next()).toBe(value)
      expect(random()).toBe(value)
      expect(randomNull()).toBe(value)
    }
  })

  it('seeds of getRandomSeed and nextSeed', () => {
    const rnd = new Random()
    const mathRandom = vi.spyOn(Math, 'random')

    mathRandom.mockReturnValue(0)
    expect(getRandomSeed()).toBe(0)
    expect(rnd.nextSeed()).toBe(0)

    mathRandom.mockReturnValue(0.5)
    expect(getRandomSeed()).toBe(2 ** 31)
    expect(rnd.nextSeed()).toBe(2 ** 31)

    // The largest number below 1
    mathRandom.mockReturnValue(1 - 2 ** -53)
    expect(getRandomSeed()).toBe(2 ** 32 - 1)
    expect(rnd.nextSeed()).toBe(2 ** 32 - 1)
  })

  it('nextRandom', () => {
    const rnd = new Random(0)
    const rndNext = rnd.nextRandom()
    // The first number of the seed 0 multiplied by 2^32
    expect(rndNext.seed).toBe(3291788386)

    // Each of the two goes on with its own numbers, whatever the other one has given
    const rndSame = new Random(3291788386)
    expect(rndNext.next()).toBe(rndSame.next())
    expect(rnd.nextSeed()).toBe(2148899895)
    expect(rndNext.next()).toBe(rndSame.next())
  })

  it('seed', () => {
    expect(new Random(0).seed).toBe(0)
    expect(new Random(-1).seed).toBe(-1)
    expect(new Random(2 ** 32).seed).toBe(2 ** 32)
    expect(new Random(null).seed).toBeNull()
    expect(new Random().seed).toBeUndefined()
  })

  it('clone', () => {
    const rnd = new Random(0)
    const rndCloneOfNew = rnd.clone()
    // The first three numbers of the seed 0, multiplied by 2^32, are 3291788386, 2148899895, and 3106429704
    expect(rnd.nextSeed()).toBe(3291788386)
    const rndCloneOfUsed = rnd.clone()
    expect(rndCloneOfNew.seed).toBe(0)
    expect(rndCloneOfUsed.seed).toBe(0)

    // Each of the three goes on from its own place, whatever the other ones have given
    expect(rndCloneOfUsed.nextSeed()).toBe(2148899895)
    expect(rndCloneOfUsed.nextSeed()).toBe(3106429704)
    expect(rnd.nextSeed()).toBe(2148899895)
    expect(rndCloneOfNew.nextSeed()).toBe(3291788386)

    expect(new Random(null).clone().seed).toBeNull()
  })

  it('stats', () => {
    // A uniform distribution on [0, 1) has the mean 1/2, the variance 1/12,
    // and the fourth central moment 1/80.
    // Over count values, their mean deviates from 1/2 by sqrt(1/12 / count) in one standard deviation,
    // and their variance from 1/12 by sqrt((1/80 - 1/144) / count),
    // so the checks below allow 5 standard deviations.
    // With a fixed seed and count, the values are the same in every run
    const count = 1_000_000
    const rnd = new Random(0)
    let sum = 0
    let sumSqr = 0
    for (let i = 0; i < count; i++) {
      const value = rnd.next()
      sum += value
      sumSqr += value * value
    }
    const avg = sum / count
    const dispersion = sumSqr / count - avg ** 2
    expect(Math.abs(avg - 1 / 2)).toBeLessThan(5 * Math.sqrt(1 / 12 / count))
    expect(Math.abs(dispersion - 1 / 12)).toBeLessThan(
      5 * Math.sqrt((1 / 80 - 1 / 144) / count),
    )
  })

  it('long sequence', () => {
    const count = 6_000_000
    const rnd = new Random(0)
    for (let i = 0; i < count; i++) {
      rnd.next()
    }
    // After count calls the state is the seed increased count times by 0x6d2b79f5 modulo 2^32
    const rndExpected = new Random(Math.imul(count, 0x6d2b79f5))
    for (let i = 0; i < 10; i++) {
      expect(rnd.next()).toBe(rndExpected.next())
    }
  })

  it('errors', () => {
    expect(() => new Random(NaN)).toThrow(
      '[random][Random] seed (NaN) must be an integer',
    )
    expect(() => new Random(1.5)).toThrow('seed (1.5)')
    expect(() => new Random(Infinity)).toThrow('seed (Infinity)')
    expect(() => getRandomFunc(1.5)).toThrow('seed (1.5)')
  })
})
