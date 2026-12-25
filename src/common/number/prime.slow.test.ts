import { describe, it, expect } from 'vitest'
import { isPrime, nextPrime, prevPrime } from './prime'

describe('prime', () => {
  // The file is a slow one to keep this test out of mutation testing, where it takes longer than the 10 s that a test
  // gets
  it('all functions agree with the sieve of Eratosthenes for every number below 1000000', () => {
    // The last of these primes is 1000003, so the loop below reaches every number below 1000000
    const primes = getPrimes(1000004)
    expect(primes).toHaveLength(78499)
    const wrongCalls: string[] = []
    for (let i = 1; i < primes.length; i++) {
      const prev = primes[i - 1]
      const next = primes[i]
      for (let value = prev; value < next; value++) {
        if (isPrime(value) !== (value === prev)) {
          wrongCalls.push(`isPrime(${value})`)
        }
        if (nextPrime(value) !== next) {
          wrongCalls.push(`nextPrime(${value})`)
        }
        if (prevPrime(value + 1) !== prev) {
          wrongCalls.push(`prevPrime(${value + 1})`)
        }
      }
    }
    expect(wrongCalls).toEqual([])
  })
})

/** The primes below limit, found by the sieve of Eratosthenes */
function getPrimes(limit: number): number[] {
  const primes: number[] = []
  const isComposite: boolean[] = []
  for (let i = 2; i < limit; i++) {
    if (!isComposite[i]) {
      primes.push(i)
      for (let j = i * i; j < limit; j += i) {
        isComposite[j] = true
      }
    }
  }
  return primes
}
