import { inspect } from 'util'
import { describe, it } from 'vitest'
import { calcPerformance } from 'rdtsc/node'
import { isPrime, nextPrime, prevPrime } from './prime'

describe('prime perf', () => {
  // Each call gets another number, as callers pass different numbers
  const SMALL: number[] = []
  const LARGE: number[] = []
  // The fraction makes V8 hold all numbers of the array as doubles, which the functions convert to 32-bit integers
  const LARGE_DOUBLES = [0.5]
  for (let i = 0; i < 100; i++) {
    SMALL.push(i)
    LARGE.push(1000000 + i)
    LARGE_DOUBLES.push(1000000 + i)
  }
  // No divisor ends the loop of isPrime for a prime, so the largest prime takes the most divisions
  const LARGEST_PRIME = 2147483647

  // A helper of its own for each function, because the closures of one function literal share their feedback in V8,
  // so a call site that saw all functions would make real calls, while a caller calls one of them directly
  function createRepeatedIsPrime(values: number[]) {
    // Vitest turns an import into a getter that every call reads, while the bundle calls the function directly
    const target = isPrime
    return () => {
      let count = 0
      for (let i = 0; i < values.length; i++) {
        if (target(values[i])) {
          count++
        }
      }
      return count
    }
  }

  function createRepeatedNextPrime(values: number[]) {
    const target = nextPrime
    return () => {
      let sum = 0
      for (let i = 0; i < values.length; i++) {
        sum += target(values[i])
      }
      return sum
    }
  }

  function createRepeatedPrevPrime(values: number[]) {
    const target = prevPrime
    return () => {
      let sum = 0
      for (let i = 0; i < values.length; i++) {
        sum += target(values[i]) ?? 0
      }
      return sum
    }
  }

  it('isPrime, nextPrime, and prevPrime on small and large numbers', () => {
    const result = calcPerformance({
      time: 5000,
      timeGc: 1000,
      funcs: [
        () => {},
        createRepeatedIsPrime(SMALL),
        createRepeatedIsPrime(LARGE),
        createRepeatedIsPrime(LARGE_DOUBLES),
        createRepeatedIsPrime([LARGEST_PRIME]),
        createRepeatedNextPrime(SMALL),
        createRepeatedNextPrime(LARGE),
        createRepeatedPrevPrime(SMALL),
        createRepeatedPrevPrime(LARGE),
      ],
    })
    console.log(
      '[test][prime] measured every path' +
        `\nresult:\n${inspect(result, { depth: null })}\n`,
    )
    // Best cycles.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [1098 +/- 39, 12654 +/- 39, 12690 +/- 0, 72009 +/- 0,
    //   1854 +/- 39, 201114 +/- 39, 2151 +/- 39, 207810 +/- 271]
    // Best gc.allocatedBytes.absoluteDiff, the mean of 3 processes +/- its 95% interval:
    // [0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0, 0 +/- 0]
  })
})
