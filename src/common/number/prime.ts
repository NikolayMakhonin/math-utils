// The largest signed 32-bit integer, 2^31 - 1. It is itself a prime, so nextPrime always finds one not above it.
// The functions convert their numbers to 32-bit integers, because numbers that V8 holds as doubles took longer without
// that: 5.9 to 7.4 times as long in isPrime, and up to 9% longer in nextPrime and prevPrime
const MAX_NUMBER = 2147483647

/* eslint-disable @typescript-eslint/no-magic-numbers -- The numbers below are the primes 2, 3, and 5, the product 6 of 2 and 3, and the distance 2 between odd numbers */

/**
 * Whether value is a prime number, which a fraction, NaN, and a number below 2 are not.
 * Throws for a value above 2^31 - 1
 */
export function isPrime(value: number): boolean {
  if (value > MAX_NUMBER) {
    throw new Error(`[isPrime] value (${value}) should be <= ${MAX_NUMBER}`)
  }
  const integer = value | 0
  // The conversion changes a fraction, NaN, and a number below -2^31, and none of them is a prime
  if (integer !== value || integer <= 1) {
    return false
  }
  if (integer <= 3) {
    return true
  }
  if (integer % 2 === 0 || integer % 3 === 0) {
    return false
  }
  // Every prime above 3 is one less or one more than a multiple of 6, because all other numbers are multiples of 2 or 3
  for (let divisor = 5; divisor * divisor <= integer; divisor += 6) {
    if (integer % divisor === 0 || integer % (divisor + 2) === 0) {
      return false
    }
  }
  return true
}

/**
 * The smallest prime number above value, also above a fraction or a negative number.
 * The largest one that it returns is 2^31 - 1, so it throws for a value >= 2^31 - 1, and also for NaN
 */
export function nextPrime(value: number): number {
  // The negated comparison also rejects NaN, which has no next prime
  if (!(value < MAX_NUMBER)) {
    throw new Error(`[nextPrime] value (${value}) should be < ${MAX_NUMBER}`)
  }
  if (value < 2) {
    return 2
  }
  const integer = value | 0
  let candidate = integer + (integer % 2 === 0 ? 1 : 2)
  while (!isPrime(candidate)) {
    candidate += 2
  }
  return candidate
}

/**
 * The largest prime number below value, also below a fraction, or null for a value <= 2, below which there is no prime.
 * Throws for a value above 2^31 - 1, and also for NaN
 */
export function prevPrime(value: number): null | number {
  // The negated comparison also rejects NaN, which has no previous prime
  if (!(value <= MAX_NUMBER)) {
    throw new Error(`[prevPrime] value (${value}) should be <= ${MAX_NUMBER}`)
  }
  if (value <= 2) {
    return null
  }
  // 2 is the only even prime, so the loop below, which tries odd numbers alone, never finds it
  if (value <= 3) {
    return 2
  }
  // Rounded up, because the integer part of a fraction lies below it and can be the prime: 7 for 7.5
  const integer = Math.ceil(value) | 0
  let candidate = integer - (integer % 2 === 0 ? 1 : 2)
  while (!isPrime(candidate)) {
    candidate -= 2
  }
  return candidate
}
