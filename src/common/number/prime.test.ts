import { describe, it, expect } from 'vitest'
import { isPrime, nextPrime, prevPrime } from './prime'

describe('prime', () => {
  it('base', () => {
    expect(isPrime(-7)).toBe(false)
    expect(isPrime(0)).toBe(false)
    expect(isPrime(1)).toBe(false)
    expect(isPrime(2)).toBe(true)
    expect(isPrime(3)).toBe(true)
    expect(isPrime(4)).toBe(false)
    expect(isPrime(25)).toBe(false)
    expect(isPrime(29)).toBe(true)
    expect(isPrime(2147483647)).toBe(true)

    expect(nextPrime(-1)).toBe(2)
    expect(nextPrime(1)).toBe(2)
    expect(nextPrime(2)).toBe(3)
    expect(nextPrime(3)).toBe(5)
    expect(nextPrime(24)).toBe(29)
    expect(nextPrime(2147483646)).toBe(2147483647)

    expect(prevPrime(-1)).toBeNull()
    expect(prevPrime(2)).toBeNull()
    expect(prevPrime(3)).toBe(2)
    expect(prevPrime(4)).toBe(3)
    expect(prevPrime(29)).toBe(23)
    expect(prevPrime(30)).toBe(29)
  })

  it('is right for fractions, NaN, and large negative numbers', () => {
    expect(isPrime(2.5)).toBe(false)
    expect(isPrime(NaN)).toBe(false)
    expect(isPrime(-Infinity)).toBe(false)
    expect(isPrime(-2147483649)).toBe(false)

    expect(nextPrime(1.5)).toBe(2)
    expect(nextPrime(2.5)).toBe(3)
    expect(nextPrime(7.5)).toBe(11)
    expect(nextPrime(-3e9)).toBe(2)

    expect(prevPrime(2.5)).toBe(2)
    expect(prevPrime(7.5)).toBe(7)
    expect(prevPrime(8.5)).toBe(7)
    expect(prevPrime(-3e9)).toBeNull()
  })

  it('errors', () => {
    expect(() => isPrime(2147483648)).toThrow(
      '[isPrime] value (2147483648) should be <= 2147483647',
    )
    expect(() => isPrime(Infinity)).toThrow(
      '[isPrime] value (Infinity) should be <= 2147483647',
    )
    expect(() => nextPrime(2147483647)).toThrow(
      '[nextPrime] value (2147483647) should be < 2147483647',
    )
    expect(() => nextPrime(2147483648)).toThrow(
      '[nextPrime] value (2147483648) should be < 2147483647',
    )
    expect(() => nextPrime(NaN)).toThrow(
      '[nextPrime] value (NaN) should be < 2147483647',
    )
    expect(() => prevPrime(2147483648)).toThrow(
      '[prevPrime] value (2147483648) should be <= 2147483647',
    )
    expect(() => prevPrime(NaN)).toThrow(
      '[prevPrime] value (NaN) should be <= 2147483647',
    )
  })

  it('nextPrime and prevPrime find the ten largest primes below 2^31', () => {
    // from: https://t5k.org/lists/2small/0bit.html
    const primes = [171, 159, 151, 105, 99, 85, 69, 61, 19, 1].map(
      o => 2 ** 31 - o,
    )
    for (let i = 1; i < primes.length; i++) {
      expect(nextPrime(primes[i - 1])).toBe(primes[i])
      expect(prevPrime(primes[i])).toBe(primes[i - 1])
    }
  })

  it('isPrime gives false for the squares of the largest primes whose squares lie below 2^31', () => {
    // 46337 is one less than a multiple of 6, and 46327 is one more
    expect(isPrime(46337 ** 2)).toBe(false)
    expect(isPrime(46327 ** 2)).toBe(false)
  })
})
