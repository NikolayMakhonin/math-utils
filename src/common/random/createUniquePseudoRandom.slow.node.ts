import { describe, it, expect } from 'vitest'
import {
  createUniquePseudoRandom,
  UNIQUE_PSEUDO_RANDOM_MAX_COUNT,
} from './createUniquePseudoRandom'

describe('createUniquePseudoRandom', () => {
  it(
    'at the largest count, the numbers have the same XOR as all numbers from 0 to count - 1',
    () => {
      const count = UNIQUE_PSEUDO_RANDOM_MAX_COUNT
      const random = createUniquePseudoRandom(count)
      for (let i = 0; i < 2; i++) {
        let hash = 0
        let hashCheck = 0
        for (let j = 0; j < count; j++) {
          hash ^= random()
          hashCheck ^= j
        }
        expect(hash).toBe(hashCheck)
      }
    },
    60 * 1000,
  )
})
